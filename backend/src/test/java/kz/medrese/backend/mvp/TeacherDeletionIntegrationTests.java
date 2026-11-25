package kz.medrese.backend.mvp;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:teacher-deletion;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS medrese",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.jpa.defer-datasource-initialization=true",
        "spring.sql.init.mode=always"
})
@AutoConfigureMockMvc
class TeacherDeletionIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired PasswordEncoder passwords;

    private User admin;
    private User teacher;
    private User student;

    @BeforeEach void createAccounts() {
        admin = account(Role.ADMIN);
        teacher = account(Role.TEACHER);
        student = account(Role.STUDENT);
    }

    @Test void deletionRequiresAdminCsrfAndTeacherTarget() throws Exception {
        mvc.perform(delete("/api/admin/teachers/" + teacher.id).with(csrf())).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/admin/teachers/" + teacher.id).with(user(teacher.email).roles("TEACHER")).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/teachers/" + teacher.id).with(user(student.email).roles("STUDENT")).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/teachers/" + teacher.id).with(user(admin.email).roles("ADMIN")))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/teachers/" + student.id).with(user(admin.email).roles("ADMIN")).with(csrf()))
                .andExpect(status().isBadRequest());
        mvc.perform(delete("/api/admin/teachers/" + admin.id).with(user(admin.email).roles("ADMIN")).with(csrf()))
                .andExpect(status().isBadRequest());
        assertThat(users.findById(teacher.id)).isPresent();
        assertThat(users.findById(student.id)).isPresent();
        assertThat(users.findById(admin.id)).isPresent();
    }

    @Test void aLateSessionCannotSignInAsAReplacementAccountWithTheSameLogin() throws Exception {
        Cookie session = mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + teacher.email + "\",\"password\":\"TestOnlyPassword123\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("SESSION");
        assertThat(session).isNotNull();
        mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isOk());
        // Simulate a session written by an in-flight response after account removal.
        users.deleteById(teacher.id);
        User replacement = account(Role.TEACHER);
        replacement.email = teacher.email;
        users.saveAndFlush(replacement);
        mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isUnauthorized());
    }

    @Test void deletesOnlyTeacherDataAndKeepsLearningRecordsAndOtherAccounts() throws Exception {
        // The application maps scalar IDs. Reproduce the production FK actions for the H2 fixture.
        foreignKey("teacher_groups", "teacher_id", "users", "");
        foreignKey("password_reset_tokens", "user_id", "users", " ON DELETE CASCADE");
        foreignKey("ai_conversations", "owner_id", "users", "");
        foreignKey("ai_pending_actions", "owner_id", "users", "");
        foreignKey("ai_messages", "conversation_id", "ai_conversations", " ON DELETE CASCADE");
        foreignKey("daily_lessons", "recorded_by", "users", " ON DELETE SET NULL");
        foreignKey("teacher_notes", "author_id", "users", " ON DELETE SET NULL");
        foreignKey("audit_logs", "actor_id", "users", " ON DELETE SET NULL");

        User other = account(Role.TEACHER);
        teacher.status = AccountStatus.BLOCKED;
        users.saveAndFlush(teacher);
        jdbc.update("INSERT INTO medrese.teacher_groups(teacher_id,group_id) VALUES (?,1),(?,2)", teacher.id, other.id);
        jdbc.update("INSERT INTO medrese.password_reset_tokens(token_hash,user_id,expires_at,created_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                "a".repeat(64), teacher.id);
        String session = session(teacher);
        String otherSession = session(other);
        UUID conversation = conversation(teacher);
        UUID otherConversation = conversation(other);
        jdbc.update("INSERT INTO medrese.ai_pending_actions(id,conversation_id,owner_id,tool_name,arguments,summary,status,expires_at,created_at) " +
                "VALUES (?, ?, ?, 'test', '{}', 'test', 'PENDING', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)", UUID.randomUUID(), conversation, teacher.id);
        jdbc.update("INSERT INTO medrese.daily_lessons(student_id,lesson_date,status,recorded_by,created_at,updated_at) " +
                "VALUES (?, ?, 'COMPLETED', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)", student.id, LocalDate.of(2026, 1, 1), teacher.id);
        jdbc.update("INSERT INTO medrese.teacher_notes(student_id,author_id,note_text,created_at) VALUES (?, ?, 'Keep this note', CURRENT_TIMESTAMP)", student.id, teacher.id);
        jdbc.update("INSERT INTO medrese.audit_logs(actor_id,action,target_type,target_id,occurred_at) VALUES (?, 'TEST', 'USER', ?, CURRENT_TIMESTAMP)", teacher.id, student.id);

        mvc.perform(delete("/api/admin/teachers/" + teacher.id).with(user(admin.email).roles("ADMIN")).with(csrf()))
                .andExpect(status().isNoContent());
        assertThat(users.findById(teacher.id)).isEmpty();
        assertThat(users.findById(student.id)).isPresent();
        assertThat(users.findById(other.id)).isPresent();
        assertThat(count("teacher_groups", "teacher_id", teacher.id)).isZero();
        assertThat(count("teacher_groups", "teacher_id", other.id)).isEqualTo(1);
        assertThat(count("password_reset_tokens", "user_id", teacher.id)).isZero();
        assertThat(count("spring_session", "primary_id", session)).isZero();
        assertThat(count("spring_session", "primary_id", otherSession)).isEqualTo(1);
        assertThat(count("ai_conversations", "id", conversation)).isZero();
        assertThat(count("ai_pending_actions", "owner_id", teacher.id)).isZero();
        assertThat(count("ai_messages", "conversation_id", conversation)).isZero();
        assertThat(count("ai_messages", "conversation_id", otherConversation)).isEqualTo(1);
        assertThat(jdbc.queryForMap("SELECT status,recorded_by FROM medrese.daily_lessons WHERE student_id=?", student.id))
                .containsEntry("status", "COMPLETED").containsEntry("recorded_by", null);
        assertThat(jdbc.queryForMap("SELECT note_text,author_id FROM medrese.teacher_notes WHERE student_id=?", student.id))
                .containsEntry("note_text", "Keep this note").containsEntry("author_id", null);
        assertThat(jdbc.queryForMap("SELECT actor_id FROM medrese.audit_logs WHERE action='TEACHER_DELETED' AND target_id=?", teacher.id))
                .containsEntry("actor_id", admin.id);
        mvc.perform(delete("/api/admin/teachers/" + teacher.id).with(user(admin.email).roles("ADMIN")).with(csrf()))
                .andExpect(status().isNotFound());
    }

    private User account(Role role) {
        User account = new User();
        account.email = UUID.randomUUID() + "@example.invalid";
        account.passwordHash = passwords.encode("TestOnlyPassword123");
        account.fullName = "Synthetic " + role;
        account.role = role;
        account.status = AccountStatus.ACTIVE;
        return users.saveAndFlush(account);
    }

    private void foreignKey(String table, String column, String target, String action) {
        jdbc.execute("ALTER TABLE medrese." + table + " ADD FOREIGN KEY (" + column + ") REFERENCES medrese." + target + "(id)" + action);
    }

    private String session(User owner) {
        String key = UUID.randomUUID().toString();
        long now = Instant.now().toEpochMilli();
        jdbc.update("INSERT INTO medrese.spring_session VALUES (?,?,?,?,?,?,?)", key, key, now, now, 3600, now + 3600000, owner.email);
        return key;
    }

    private UUID conversation(User owner) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO medrese.ai_conversations(id,owner_id,title,language,created_at,updated_at) VALUES (?, ?, 'test', 'kk', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)", id, owner.id);
        jdbc.update("INSERT INTO medrese.ai_messages(conversation_id,role,content,created_at) VALUES (?, 'user', 'test', CURRENT_TIMESTAMP)", id);
        return id;
    }

    private int count(String table, String column, Object value) {
        return jdbc.queryForObject("SELECT count(*) FROM medrese." + table + " WHERE " + column + "=?", Integer.class, value);
    }
}
