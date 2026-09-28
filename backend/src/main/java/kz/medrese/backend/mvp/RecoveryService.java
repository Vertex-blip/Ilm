package kz.medrese.backend.mvp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth/recovery")
class RecoveryController {
    private final RecoveryService recovery;

    RecoveryController(RecoveryService recovery) { this.recovery = recovery; }

    record Start(@NotBlank @Size(max = 255) String identifier, RecoveryChannel channel) { }
    record EmailReset(@NotBlank String token, @NotBlank @Size(min = 12, max = 128) String newPassword) { }
    record SmsReset(@NotBlank @Size(max = 255) String identifier,
                    @NotBlank @Pattern(regexp = "[0-9]{4,10}") String code,
                    @NotBlank @Size(min = 12, max = 128) String newPassword) { }
    enum RecoveryChannel { EMAIL, SMS }

    @PostMapping("/start")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void start(@Valid @RequestBody Start input, HttpServletRequest request) {
        recovery.start(input.identifier(), input.channel(), request.getRemoteAddr());
    }

    @PostMapping("/email/complete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void completeEmail(@Valid @RequestBody EmailReset input, HttpServletRequest request) {
        recovery.completeEmail(input.token(), input.newPassword(), request.getRemoteAddr());
    }

    @PostMapping("/sms/complete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void completeSms(@Valid @RequestBody SmsReset input, HttpServletRequest request) {
        recovery.completeSms(input.identifier(), input.code(), input.newPassword(), request.getRemoteAddr());
    }
}

@Service
class RecoveryService {
    private static final Logger log = LoggerFactory.getLogger(RecoveryService.class);
    private static final Duration EMAIL_LIFETIME = Duration.ofMinutes(15);
    private final UserRepository users;
    private final PasswordResetTokenRepository tokens;
    private final PasswordEncoder passwords;
    private final RecoveryDelivery delivery;
    private final AuthRateLimiter limiter;
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final TransactionTemplate transactions;
    private final SecureRandom random = new SecureRandom();

    RecoveryService(UserRepository users, PasswordResetTokenRepository tokens, PasswordEncoder passwords,
                    RecoveryDelivery delivery, AuthRateLimiter limiter, JdbcTemplate jdbc, AuditService audit,
                    PlatformTransactionManager transactionManager) {
        this.users = users;
        this.tokens = tokens;
        this.passwords = passwords;
        this.delivery = delivery;
        this.limiter = limiter;
        this.jdbc = jdbc;
        this.audit = audit;
        this.transactions = new TransactionTemplate(transactionManager);
    }

    void start(String identifier, RecoveryController.RecoveryChannel channel, String ip) {
        if (channel == null) throw ApiFailure.invalid("Choose a recovery channel");
        limiter.check("recovery-ip:" + ip, 8, Duration.ofHours(1));
        String normalized = normalize(identifier);
        limiter.check("recovery-user:" + normalized, 4, Duration.ofHours(1));
        if (channel == RecoveryController.RecoveryChannel.EMAIL && !delivery.emailAvailable()
                || channel == RecoveryController.RecoveryChannel.SMS && !delivery.smsAvailable()) throw unavailable();
        Optional<User> account = findAccount(normalized);
        if (account.isEmpty() || account.get().status == AccountStatus.BLOCKED) return;
        User user = account.get();
        limiter.check("recovery-account:" + user.id, 4, Duration.ofHours(1));
        if (channel == RecoveryController.RecoveryChannel.EMAIL) {
            if (user.recoveryEmail == null || user.recoveryEmail.isBlank()) return;
            byte[] bytes = new byte[32];
            random.nextBytes(bytes);
            String secret = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            String hash = hash(secret);
            transactions.executeWithoutResult(status -> {
                tokens.deleteByUserId(user.id);
                PasswordResetToken token = new PasswordResetToken();
                token.tokenHash = hash;
                token.userId = user.id;
                token.createdAt = Instant.now();
                token.expiresAt = token.createdAt.plus(EMAIL_LIFETIME);
                tokens.save(token);
            });
            try {
                delivery.sendEmail(user.recoveryEmail, secret);
            } catch (RuntimeException ignored) {
                log.warn("Password recovery email delivery failed");
                transactions.executeWithoutResult(status -> tokens.deleteById(hash));
            }
        } else if (user.recoveryPhone != null && user.recoveryPhone.matches("\\+[1-9][0-9]{7,14}")) {
            try { delivery.startSms(user.recoveryPhone); }
            catch (RuntimeException ignored) { log.warn("Password recovery SMS delivery failed"); }
        }
    }

    void completeEmail(String secret, String newPassword, String ip) {
        limiter.check("recovery-email-complete:" + ip, 20, Duration.ofHours(1));
        if (!secret.matches("[A-Za-z0-9_-]{43}")) throw invalidCode();
        transactions.executeWithoutResult(status -> {
            PasswordResetToken token = tokens.lockByHash(hash(secret)).orElseThrow(RecoveryService::invalidCode);
            if (token.consumedAt != null || !token.expiresAt.isAfter(Instant.now())) throw invalidCode();
            User user = users.findById(token.userId).orElseThrow(RecoveryService::invalidCode);
            changePassword(user, newPassword);
            token.consumedAt = Instant.now();
            tokens.save(token);
        });
    }

    void completeSms(String identifier, String code, String newPassword, String ip) {
        limiter.check("recovery-sms-complete:" + ip, 12, Duration.ofMinutes(15));
        if (!delivery.smsAvailable()) throw unavailable();
        Optional<User> account = findAccount(normalize(identifier));
        if (account.isEmpty() || account.get().status == AccountStatus.BLOCKED
                || account.get().recoveryPhone == null) throw invalidCode();
        User user = account.get();
        if (!delivery.checkSms(user.recoveryPhone, code)) throw invalidCode();
        transactions.executeWithoutResult(status -> {
            User current = users.findById(user.id).orElseThrow(RecoveryService::invalidCode);
            changePassword(current, newPassword);
            tokens.deleteByUserId(current.id);
        });
    }

    private void changePassword(User user, String newPassword) {
        if (passwords.matches(newPassword, user.passwordHash)) throw ApiFailure.invalid("Choose a different password");
        user.passwordHash = passwords.encode(newPassword);
        user.mustChangePassword = false;
        users.save(user);
        // Spring Session stores the principal name in the private JDBC schema.
        jdbc.update("DELETE FROM medrese.SPRING_SESSION WHERE PRINCIPAL_NAME = ?", user.email);
        audit.record(user.id, "PASSWORD_RESET", "USER", user.id);
    }

    private Optional<User> findAccount(String identifier) {
        return users.findByEmail(identifier)
                .or(() -> users.findByRecoveryEmail(identifier))
                .or(() -> users.findByRecoveryPhone(identifier));
    }

    private static String normalize(String value) { return value.trim().toLowerCase(Locale.ROOT); }
    private static String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            return HexFormat.of().formatHex(digest);
        } catch (java.security.NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }
    private static ApiFailure invalidCode() {
        return new ApiFailure(HttpStatus.BAD_REQUEST, "Invalid or expired recovery code", "RECOVERY_INVALID");
    }
    private static ApiFailure unavailable() {
        return new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, "Recovery service is temporarily unavailable", "RECOVERY_UNAVAILABLE");
    }
}
