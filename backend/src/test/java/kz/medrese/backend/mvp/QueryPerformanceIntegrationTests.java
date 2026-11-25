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
    @Autowired LessonRepository lessons;
    @Autowired TaskRepository tasks;
    @Autowired TeacherAvatarRepository avatars;

    User teacher;
    User student;
    User other;
    User pending;

    @BeforeEach void setup() {
        SqlCapture.stop();
        avatars.deleteAll();
        tasks.deleteAll();
        lessons.deleteAll();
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

    @Test void ownProfileReadsPhotoPresenceWithoutDownloadingTheImageFromTheDatabase() throws Exception {
        SqlCapture.start();
        mvc.perform(get("/api/students/me").with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(student.id))
                .andExpect(jsonPath("$.groupCode").value("GROUP_1"))
                .andExpect(jsonPath("$.hasPhoto").value(true));
        assertThat(SqlCapture.queries()).hasSize(3).allSatisfy(sql ->
                assertThat(sql).doesNotContain(".photo_content_type", ".photo_data,"));
    }

    @Test void homeHistoryLimitsAreAppliedByTheDatabaseAndFullHistoryRemainsAvailable() throws Exception {
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        for (int day = 0; day < 9; day++) createLesson(student, today.minusDays(day), LessonStatus.COMPLETED);
        createLesson(other, today, LessonStatus.ABSENT);
        for (int index = 0; index < 5; index++) createTask(student, today.plusDays(index));
        createTask(other, today.plusDays(10));

        SqlCapture.start();
        mvc.perform(get("/api/students/me/lessons").param("limit", "6")
                        .with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(6))
                .andExpect(jsonPath("$[0].date").value(today.toString()))
                .andExpect(jsonPath("$[5].date").value(today.minusDays(5).toString()));
        assertThat(SqlCapture.queries()).anySatisfy(sql -> assertThat(sql)
                .contains("daily_lessons").contains("fetch first ? rows only"));

        SqlCapture.start();
        mvc.perform(get("/api/students/me/tasks").param("limit", "3")
                        .with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].dueDate").value(today.plusDays(4).toString()))
                .andExpect(jsonPath("$[2].dueDate").value(today.plusDays(2).toString()));
        assertThat(SqlCapture.queries()).anySatisfy(sql -> assertThat(sql)
                .contains("student_tasks").contains("fetch first ? rows only"));

        mvc.perform(get("/api/students/me/lessons").with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(9));
        mvc.perform(get("/api/students/me/tasks").with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(5));
    }

    @Test void homeHistoryLimitsRejectInvalidInputAndKeepStudentAuthorization() throws Exception {
        for (String path : List.of("/api/students/me/lessons", "/api/students/me/tasks")) {
            for (String limit : List.of("0", "-1", "101", "2147483648", "all")) {
                mvc.perform(get(path).param("limit", limit).with(user(student.email).roles("STUDENT")))
                        .andExpect(status().isBadRequest());
            }
            mvc.perform(get(path).param("limit", "3")).andExpect(status().isUnauthorized());
            mvc.perform(get(path).param("limit", "3").with(user(teacher.email).roles("TEACHER")))
                    .andExpect(status().isForbidden());
            mvc.perform(get(path).param("limit", "3").with(user(pending.email).roles("STUDENT")))
                    .andExpect(status().isForbidden());
        }
    }

    @Test void staffStatisticsAggregateAuthorizedActiveStudentsWithoutFetchingTheirProfilesOrLessonNotes() throws Exception {
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        User peer = create("performance-peer", Role.STUDENT, AccountStatus.ACTIVE, group("GROUP_1"));
        User blocked = create("performance-blocked", Role.STUDENT, AccountStatus.BLOCKED, group("GROUP_1"));
        createLesson(student, today, LessonStatus.COMPLETED);
        createLesson(peer, today, LessonStatus.COMPLETED);
        createLesson(other, today, LessonStatus.ABSENT);
        createLesson(blocked, today, LessonStatus.PARTIAL);
        createLesson(student, today.minusDays(1), LessonStatus.NOT_COMPLETED);

        SqlCapture.start();
        mvc.perform(get("/api/stats").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalStudents").value(2))
                .andExpect(jsonPath("$.studentsPerGroup.GROUP_1").value(2))
                .andExpect(jsonPath("$.studentsPerGroup.GROUP_2").value(0))
                .andExpect(jsonPath("$.today.COMPLETED").value(2))
                .andExpect(jsonPath("$.today.PARTIAL").value(0))
                .andExpect(jsonPath("$.today.ABSENT").value(0))
                .andExpect(jsonPath("$.monthMetrics.daily").isArray())
                .andExpect(jsonPath("$.weekMetrics.daily[-1].completed").value(2));
        assertThat(SqlCapture.queries()).hasSize(4).allSatisfy(sql -> assertThat(sql)
                .doesNotContain("photo_data", "teacher_note", ".memorized_juz"));
        assertThat(SqlCapture.queries()).filteredOn(sql -> sql.contains(" group by ")).hasSize(2);

        User admin = create("performance-stats-admin", Role.ADMIN, AccountStatus.ACTIVE, null);
        mvc.perform(get("/api/stats").with(user(admin.email).roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalStudents").value(3))
                .andExpect(jsonPath("$.studentsPerGroup.GROUP_2").value(1))
                .andExpect(jsonPath("$.today.ABSENT").value(1));

        assignments.deleteAll();
        mvc.perform(get("/api/stats").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalStudents").value(0))
                .andExpect(jsonPath("$.today.COMPLETED").value(0));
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

    private void createLesson(User account, LocalDate date, LessonStatus status) {
        DailyLesson lesson = new DailyLesson();
        lesson.studentId = account.id;
        lesson.date = date;
        lesson.status = status;
        lesson.teacherNote = "Private teacher note";
        lesson.recordedBy = teacher.id;
        lessons.save(lesson);
    }

    private void createTask(User account, LocalDate date) {
        StudentTask task = new StudentTask();
        task.studentId = account.id;
        task.type = ProgressType.REVISION;
        task.pageFrom = 1;
        task.pageTo = 2;
        task.dueDate = date;
        task.assignedBy = teacher.id;
        tasks.save(task);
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
