package kz.medrese.backend.mvp;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthRateLimiterTests {
    @Test void rejectsRequestsBeyondConfiguredWindowLimit() {
        AuthRateLimiter limiter = new AuthRateLimiter();
        limiter.check("login-ip:127.0.0.1", 2, Duration.ofMinutes(15));
        limiter.check("login-ip:127.0.0.1", 2, Duration.ofMinutes(15));
        assertThatThrownBy(() -> limiter.check("login-ip:127.0.0.1", 2, Duration.ofMinutes(15)))
                .isInstanceOf(ApiFailure.class)
                .satisfies(error -> org.assertj.core.api.Assertions.assertThat(((ApiFailure) error).status())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }
}
