package kz.medrese.backend.mvp;

import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AuthService {
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final PasswordEncoder passwords;
    private final AuditService audit;

    AuthService(UserRepository users, ProfileRepository profiles, PasswordEncoder passwords, AuditService audit) {
        this.users = users;
        this.profiles = profiles;
        this.passwords = passwords;
        this.audit = audit;
    }

    static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }
    static String normalizeLogin(String login) { return normalizeEmail(login); }

    @Transactional
    ApiDtos.UserView changePassword(ApiDtos.ChangePassword input) {
        User user = current();
        if (!passwords.matches(input.currentPassword(), user.passwordHash)) throw ApiFailure.invalid("Invalid current password");
        if (passwords.matches(input.newPassword(), user.passwordHash)) throw ApiFailure.invalid("Choose a different password");
        user.passwordHash = passwords.encode(input.newPassword());
        user.mustChangePassword = false;
        users.save(user);
        audit.record(user.id, "PASSWORD_CHANGED", "USER", user.id);
        return view(user);
    }

    @Transactional
    ApiDtos.UserView register(ApiDtos.Register input) {
        String email = normalizeEmail(input.email());
        if (users.existsByEmail(email)) throw ApiFailure.conflict("Email is already registered");
        if (input.fullName().trim().length() < 2) throw ApiFailure.invalid("Invalid full name");
        User user = new User();
        user.email = email;
        user.recoveryEmail = email;
        user.passwordHash = passwords.encode(input.password());
        user.fullName = input.fullName().trim();
        user.role = Role.STUDENT;
        user.status = AccountStatus.PENDING;
        users.save(user);
        StudentProfile profile = new StudentProfile();
        profile.userId = user.id;
        profiles.save(profile);
        audit.record(null, "USER_CREATED", "USER", user.id);
        return view(user);
    }

    @Transactional(readOnly = true)
    User current() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken)
            throw new ApiFailure(HttpStatus.UNAUTHORIZED, "Session expired", "SESSION_EXPIRED");
        return users.findByEmail(auth.getName()).orElseThrow(() ->
                new ApiFailure(HttpStatus.UNAUTHORIZED, "Session expired", "SESSION_EXPIRED"));
    }

    static ApiDtos.UserView view(User user) {
        return new ApiDtos.UserView(user.id, user.email, user.fullName, user.role, user.status, user.mustChangePassword,
                user.createdAt, user.updatedAt);
    }
}
