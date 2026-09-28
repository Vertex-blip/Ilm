package kz.medrese.backend.mvp;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:recoverytest;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS medrese",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.defer-datasource-initialization=true", "spring.sql.init.mode=always"
})
class RecoveryServiceTests {
    @Autowired RecoveryService recovery;
    @Autowired UserRepository users;
    @Autowired PasswordResetTokenRepository tokens;
    @Autowired PasswordEncoder passwords;
    @Autowired JdbcTemplate jdbc;
    @MockitoBean RecoveryDelivery delivery;
    private User teacher;

    @BeforeEach void setup() {
        tokens.deleteAll();
        users.deleteAll();
        reset(delivery);
        teacher = new User();
        teacher.email = "ustaz-login";
        teacher.recoveryEmail = "ustaz@example.com";
        teacher.recoveryPhone = "+77000000001";
        teacher.fullName = "Teacher";
        teacher.passwordHash = passwords.encode("OldPassword123");
        teacher.role = Role.TEACHER;
        teacher.status = AccountStatus.ACTIVE;
        teacher = users.save(teacher);
    }

    @Test void emailLinkIsOneTimeAndRevokesPersistedSessions() {
        when(delivery.emailAvailable()).thenReturn(true);
        String sessionId = UUID.randomUUID().toString();
        jdbc.update("INSERT INTO medrese.SPRING_SESSION (PRIMARY_ID, SESSION_ID, CREATION_TIME, LAST_ACCESS_TIME, MAX_INACTIVE_INTERVAL, EXPIRY_TIME, PRINCIPAL_NAME) VALUES (?, ?, 1, 1, 1000, 1001, ?)",
                sessionId, sessionId, teacher.email);

        recovery.start("ustaz-login", RecoveryController.RecoveryChannel.EMAIL, "192.0.2.101");
        var capture = org.mockito.ArgumentCaptor.forClass(String.class);
        verify(delivery).sendEmail(eq("ustaz@example.com"), capture.capture());
        String secret = capture.getValue();
        assertThat(secret).hasSize(43);
        assertThat(tokens.findAll()).hasSize(1);
        assertThat(tokens.findAll().get(0).tokenHash).doesNotContain(secret);

        recovery.completeEmail(secret, "NewPassword123", "192.0.2.101");
        assertThat(passwords.matches("NewPassword123", users.findById(teacher.id).orElseThrow().passwordHash)).isTrue();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM medrese.SPRING_SESSION WHERE PRINCIPAL_NAME = ?",
                Integer.class, teacher.email)).isZero();
        assertThatThrownBy(() -> recovery.completeEmail(secret, "AnotherPassword123", "192.0.2.101"))
                .isInstanceOf(ApiFailure.class);
    }

    @Test void smsRequiresProviderApprovalBeforePasswordChanges() {
        when(delivery.smsAvailable()).thenReturn(true);
        when(delivery.checkSms(anyString(), anyString())).thenReturn(false, true);
        recovery.start("ustaz-login", RecoveryController.RecoveryChannel.SMS, "192.0.2.102");
        verify(delivery).startSms("+77000000001");
        assertThatThrownBy(() -> recovery.completeSms("ustaz-login", "123456", "NewPassword123", "192.0.2.102"))
                .isInstanceOf(ApiFailure.class);
        assertThat(passwords.matches("OldPassword123", users.findById(teacher.id).orElseThrow().passwordHash)).isTrue();
        recovery.completeSms("ustaz-login", "123456", "NewPassword123", "192.0.2.102");
        assertThat(passwords.matches("NewPassword123", users.findById(teacher.id).orElseThrow().passwordHash)).isTrue();
    }
}
