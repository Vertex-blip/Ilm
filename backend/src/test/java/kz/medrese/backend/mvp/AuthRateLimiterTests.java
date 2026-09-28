package kz.medrese.backend.mvp;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuthRateLimiterTests {
    @Test void rejectsRequestsBeyondConfiguredWindowLimit() {
        JdbcTemplate jdbc = new JdbcTemplate(new DriverManagerDataSource(
                "jdbc:h2:mem:ratelimittest;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "sa", ""));
        jdbc.execute("CREATE SCHEMA IF NOT EXISTS medrese");
        jdbc.execute("CREATE TABLE IF NOT EXISTS medrese.auth_rate_limits (key_hash VARCHAR(64) PRIMARY KEY, hit_count INTEGER NOT NULL, expires_at BIGINT NOT NULL)");
        AuthRateLimiter limiter = new AuthRateLimiter(jdbc);
        limiter.check("login-ip:127.0.0.1", 2, Duration.ofMinutes(15));
        AuthRateLimiter nextContainer = new AuthRateLimiter(jdbc);
        nextContainer.check("login-ip:127.0.0.1", 2, Duration.ofMinutes(15));
        assertThatThrownBy(() -> nextContainer.check("login-ip:127.0.0.1", 2, Duration.ofMinutes(15)))
                .isInstanceOf(ApiFailure.class)
                .satisfies(error -> org.assertj.core.api.Assertions.assertThat(((ApiFailure) error).status())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "SELECT key_hash FROM medrese.auth_rate_limits", String.class)).doesNotContain("127.0.0.1");
    }
}
