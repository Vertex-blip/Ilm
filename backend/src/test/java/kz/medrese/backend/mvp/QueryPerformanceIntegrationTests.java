package kz.medrese.backend.mvp;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.hibernate.resource.jdbc.spi.StatementInspector;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:medreseperformance;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS medrese",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.jpa.defer-datasource-initialization=true",
        "spring.sql.init.mode=always",
        "spring.jpa.properties.hibernate.session_factory.statement_inspector=kz.medrese.backend.mvp.QueryPerformanceIntegrationTests$SqlCapture"
})
@AutoConfigureMockMvc
class QueryPerformanceIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired ProfileRepository profiles;
    @Autowired GroupRepository groups;
    @Autowired TeacherGroupRepository assignments;
    @Autowired ProgressRepository progress;
    @Autowired TeacherAvatarRepository avatars;

    User teacher;
    User student;
    User other;
    User pending;

    @BeforeEach void setup() {
        SqlCapture.stop();
        avatars.deleteAll();
        progress.deleteAll();
        assignments.deleteAll();
        profiles.deleteAll();
        users.deleteAll();
        Long group1 = group("GROUP_1");
        Long group2 = group("GROUP_2");
        teacher = create("performance-teacher", Role.TEACHER, AccountStatus.ACTIVE, null);
        student = create("performance-student", Role.STUDENT, AccountStatus.ACTIVE, group1);
        other = create("performance-other", Role.STUDENT, AccountStatus.ACTIVE, group2);
        pending = create("performance-pending", Role.STUDENT, AccountStatus.PENDING, null);
        TeacherGroup assignment = new TeacherGroup();
        assignment.teacherId = teacher.id;
        assignment.groupId = group1;
        assignments.save(assignment);
    }

    @AfterEach void cleanup() {
        SqlCapture.stop();
        SecurityContextHolder.clearContext();
    }

    @Test void studentListHasPhotoMetadataAndIncludesOnlyAssignedAndPendingStudents() throws Exception {
        SqlCapture.start();
        mvc.perform(get("/api/students").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(student.id))
                .andExpect(jsonPath("$[0].hasPhoto").value(true))
                .andExpect(jsonPath("$[0].groupCode").value("GROUP_1"))
                .andExpect(jsonPath("$[1].id").value(pending.id))
                .andExpect(jsonPath("$[1].hasPhoto").value(false));
        assertThat(SqlCapture.queries()).hasSize(3).allSatisfy(sql ->
                assertThat(sql).doesNotContain(".photo_content_type", ".photo_data,"));
    }

    @Test void journalFiltersByTeacherGroupWithoutReadingPhotos() throws Exception {
        LocalDate date = LocalDate.of(2026, 9, 21);
        createProgress(student, date);
        createProgress(other, date);
        SqlCapture.start();
        mvc.perform(get("/api/students/quran-journal").param("date", date.toString())
                        .with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].studentId").value(student.id));
        assertThat(SqlCapture.queries()).hasSize(3).allSatisfy(sql -> assertThat(sql).doesNotContain("photo_data"));
        SqlCapture.start();
        mvc.perform(get("/api/students/quran-journal").param("startDate", date.toString())
                        .param("endDate", date.plusDays(6).toString()).with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].studentId").value(student.id));
        assertThat(SqlCapture.queries()).hasSize(3).allSatisfy(sql -> assertThat(sql).doesNotContain("photo_data"));
    }

    @Test void teacherProfileReadsAvatarTimestampWithoutImagePayload() throws Exception {
        TeacherAvatar avatar = new TeacherAvatar();
        avatar.teacherId = teacher.id;
        avatar.imageData = new byte[128];
        avatar.contentType = "image/png";
        avatar.updatedAt = Instant.parse("2026-09-21T10:00:00Z");
        avatars.save(avatar);
        SqlCapture.start();
        mvc.perform(get("/api/teacher/profile").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.studentCount").value(1))
                .andExpect(jsonPath("$.avatarUrl").value("/api/teacher/profile/avatar?v=" + avatar.updatedAt.toEpochMilli()));
        assertThat(SqlCapture.queries()).hasSize(6).allSatisfy(sql -> assertThat(sql).doesNotContain("image_data"));
    }

    @Test void currentAccountRoleAndBlockingStillApplyToEveryRequest() throws Exception {
        mvc.perform(get("/api/admin/users").with(user(teacher.email).roles("ADMIN")))
                .andExpect(status().isForbidden());
        teacher.status = AccountStatus.BLOCKED;
        users.save(teacher);
        mvc.perform(get("/api/students").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ACCOUNT_BLOCKED"));
    }

    @Test void sessionRestorationReadsAccountOnceAndChecksChangesOnEveryRequest() throws Exception {
        SqlCapture.start();
        mvc.perform(get("/api/auth/me").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(teacher.id))
                .andExpect(jsonPath("$.role").value("TEACHER"))
                .andExpect(jsonPath("$.status").value("ACTIVE"));
        assertThat(SqlCapture.queries()).hasSize(1);

        SqlCapture.stop();
        teacher.role = Role.STUDENT;
        teacher.status = AccountStatus.PENDING;
        users.save(teacher);
        SqlCapture.start();
        mvc.perform(get("/api/auth/me").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.status").value("PENDING"));
        assertThat(SqlCapture.queries()).hasSize(1);
        mvc.perform(get("/api/students").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isForbidden());

        SqlCapture.stop();
        teacher.status = AccountStatus.BLOCKED;
        users.save(teacher);
        SqlCapture.start();
        mvc.perform(get("/api/auth/me").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ACCOUNT_BLOCKED"));
        assertThat(SqlCapture.queries()).hasSize(1);
    }

    @Test void noAssignedGroupsDenyAllStudentAndJournalRows() throws Exception {
        createProgress(student, LocalDate.of(2026, 9, 21));
        assignments.deleteAll();
        mvc.perform(get("/api/students").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/students/quran-journal").param("date", "2026-09-21")
                        .with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }

    @Test void administratorsStillSeeEveryStudentAndJournalGroup() throws Exception {
        User admin = create("performance-admin", Role.ADMIN, AccountStatus.ACTIVE, null);
        LocalDate date = LocalDate.of(2026, 9, 21);
        createProgress(student, date);
        createProgress(other, date);
        mvc.perform(get("/api/students").with(user(admin.email).roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
        mvc.perform(get("/api/students/quran-journal").param("date", date.toString())
                        .with(user(admin.email).roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
    }

    private User create(String email, Role role, AccountStatus status, Long groupId) {
        User account = new User();
        account.email = email;
        account.fullName = "Performance Test";
        account.passwordHash = "unused-with-mock-principal";
        account.role = role;
        account.status = status;
        users.save(account);
        if (role == Role.STUDENT) {
            StudentProfile profile = new StudentProfile();
            profile.userId = account.id;
            profile.groupId = groupId;
            if (status == AccountStatus.ACTIVE) {
                profile.photoData = new byte[128];
                profile.photoContentType = "image/png";
            }
            profiles.save(profile);
        }
        return account;
    }

    private Long group(String code) {
        return groups.findByCode(code).orElseGet(() -> {
            StudentGroup group = new StudentGroup();
            group.code = code;
            return groups.save(group);
        }).id;
    }

    private void createProgress(User account, LocalDate date) {
        QuranProgress entry = new QuranProgress();
        entry.studentId = account.id;
        entry.date = date;
        entry.surah = 1;
        entry.ayahFrom = 1;
        entry.ayahTo = 7;
        entry.type = ProgressType.NEW_MEMORIZATION;
        entry.quality = ProgressQuality.GOOD;
        entry.recordedBy = teacher.id;
        progress.save(entry);
    }

    public static class SqlCapture implements StatementInspector {
        private static final ThreadLocal<List<String>> CAPTURED = new ThreadLocal<>();
        static void start() { CAPTURED.set(new ArrayList<>()); }
        static void stop() { CAPTURED.remove(); }
        static List<String> queries() { return List.copyOf(CAPTURED.get()); }
        @Override public String inspect(String sql) {
            List<String> statements = CAPTURED.get();
            if (statements != null) statements.add(sql);
            return sql;
        }
    }
}
