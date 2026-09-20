package kz.medrese.backend.mvp;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
class AuthRateLimiter {
    private record Counter(int count, Instant expires) { }
    private final ConcurrentHashMap<String, Counter> attempts = new ConcurrentHashMap<>();

    void check(String key, int limit, Duration window) {
        Instant now = Instant.now();
        if (attempts.size() > 10000) {
            attempts.entrySet().removeIf(entry -> !entry.getValue().expires.isAfter(now));
            if (attempts.size() > 10000) {
                throw new ApiFailure(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again later.");
            }
        }
        Counter next = attempts.compute(key, (unused, old) ->
                old == null || !old.expires.isAfter(now)
                        ? new Counter(1, now.plus(window))
                        : new Counter(old.count + 1, old.expires));
        if (next.count > limit) {
            throw new ApiFailure(HttpStatus.TOO_MANY_REQUESTS, "Too many requests. Try again later.");
        }
    }
}
