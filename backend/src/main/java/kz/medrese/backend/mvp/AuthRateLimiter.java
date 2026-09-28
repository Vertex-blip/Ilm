package kz.medrese.backend.mvp;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class AuthRateLimiter {
    private record Counter(int hits, long expiresAt) { }
    private final JdbcTemplate jdbc;
    private final AtomicInteger cleanupCounter = new AtomicInteger();

    AuthRateLimiter(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional
    void check(String key, int limit, Duration window) {
        long now = Instant.now().toEpochMilli();
        if (cleanupCounter.incrementAndGet() % 256 == 0) {
            jdbc.update("DELETE FROM medrese.auth_rate_limits WHERE expires_at < ?", now - Duration.ofDays(1).toMillis());
        }
        String hash = hash(key);
        List<Counter> rows = jdbc.query(
                "SELECT hit_count, expires_at FROM medrese.auth_rate_limits WHERE key_hash = ? FOR UPDATE",
                (rs, row) -> new Counter(rs.getInt(1), rs.getLong(2)), hash);
        if (rows.isEmpty()) {
            try {
                jdbc.update("INSERT INTO medrese.auth_rate_limits (key_hash, hit_count, expires_at) VALUES (?, 1, ?)",
                        hash, now + window.toMillis());
                return;
            } catch (DuplicateKeyException conflict) {
                throw limited();
            }
        }
        Counter previous = rows.get(0);
        if (previous.expiresAt <= now) {
            jdbc.update("UPDATE medrese.auth_rate_limits SET hit_count = 1, expires_at = ? WHERE key_hash = ?",
                    now + window.toMillis(), hash);
            return;
        }
        if (previous.hits >= limit) throw limited();
        jdbc.update("UPDATE medrese.auth_rate_limits SET hit_count = ? WHERE key_hash = ?", previous.hits + 1, hash);
    }

    private static String hash(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
    }
    private static ApiFailure limited() {
        return new ApiFailure(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again later.", "RATE_LIMITED");
    }
}
