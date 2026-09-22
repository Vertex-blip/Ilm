package kz.medrese.backend.mvp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.time.LocalDate;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:medresetest;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver"
})
@AutoConfigureMockMvc
class MvpIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;
    @Autowired GroupRepository groups;
    @Autowired ProfileRepository profiles;
    @Autowired TeacherGroupRepository teacherGroups;
    @Autowired LessonRepository lessons;
    @Autowired ProgressRepository progress;
    @Autowired NoteRepository notes;
    @Autowired AuditRepository audit;
    @Autowired PasswordEncoder passwords;
    @Autowired JdbcTemplate jdbc;

    User admin;
    User teacher;
    User student;
    User other;
    User pending;
    StudentGroup group1;
    StudentGroup group2;

    @BeforeEach void setup() {
        audit.deleteAll();
        notes.deleteAll();
        progress.deleteAll();
        lessons.deleteAll();
        teacherGroups.deleteAll();
        profiles.deleteAll();
        users.deleteAll();
        group1 = groups.findByCode("GROUP_1").orElseThrow();
        group2 = groups.findByCode("GROUP_2").orElseThrow();
        admin = create("admin@example.com", Role.ADMIN, AccountStatus.ACTIVE, null);
        teacher = create("teacher@example.com", Role.TEACHER, AccountStatus.ACTIVE, null);
        student = create("student@example.com", Role.STUDENT, AccountStatus.ACTIVE, group1.id);
        other = create("other@example.com", Role.STUDENT, AccountStatus.ACTIVE, group2.id);
        pending = create("pending@example.com", Role.STUDENT, AccountStatus.PENDING, null);
        TeacherGroup assignment = new TeacherGroup();
        assignment.teacherId = teacher.id;
        assignment.groupId = group1.id;
        teacherGroups.save(assignment);
    }

    private User create(String email, Role role, AccountStatus status, Long groupId) {
        User user = new User();
        user.email = email;
        user.fullName = "Test Person";
        user.passwordHash = passwords.encode("ValidPassword123");
        user.role = role;
        user.status = status;
        users.save(user);
        if (role == Role.STUDENT) {
            StudentProfile profile = new StudentProfile();
            profile.userId = user.id;
            profile.groupId = groupId;
            profiles.save(profile);
        }
        return user;
    }

    @Test void healthIsPublic() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test void unknownAndProtectedPathsAreDeniedWithoutInternals() throws Exception {
        String body = mvc.perform(get("/api/students")).andExpect(status().isForbidden())
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("Exception", "java.", "org.springframework", "password_hash");
        mvc.perform(get("/api/unknown")).andExpect(status().isForbidden());
        mvc.perform(post("/api/health").with(csrf())).andExpect(status().isForbidden());
    }

    @Test void csrfIsRequiredForRegistrationAndLogin() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(registerBody("new@example.com"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"student@example.com\",\"password\":\"ValidPassword123\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test void registrationForcesStudentPendingAndHashesPassword() throws Exception {
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content(registerBody("NEW@EXAMPLE.COM"))).andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
        User created = users.findByEmail("new@example.com").orElseThrow();
        assertThat(created.passwordHash).isNotEqualTo("ValidPassword123");
        assertThat(passwords.matches("ValidPassword123", created.passwordHash)).isTrue();
        assertThat(profiles.findByUserId(created.id).orElseThrow().groupId).isNull();
    }

    @Test void registrationRejectsRoleStatusAndGroupInjection() throws Exception {
        mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"injected@example.com\",\"password\":\"ValidPassword123\","
                        + "\"fullName\":\"Injected User\",\"role\":\"ADMIN\",\"status\":\"ACTIVE\","
                        + "\"groupCode\":\"GROUP_1\"}"))
                .andExpect(status().isBadRequest());
        assertThat(users.findByEmail("injected@example.com")).isEmpty();
    }

    @Test void loginUsesSessionAndLogoutInvalidatesIt() throws Exception {
        Cookie session = mvc.perform(post("/api/auth/login")
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"student@example.com\",\"password\":\"ValidPassword123\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("SESSION");
        assertThat(session).isNotNull();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM medrese.SPRING_SESSION", Integer.class)).isPositive();
        mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("student@example.com"))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
        mvc.perform(post("/api/auth/logout").cookie(session).with(csrf()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isForbidden());
    }

    @Test void httpsSessionCookieIsSecure() throws Exception {
        mvc.perform(post("/api/auth/login").secure(true)
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"student@example.com\",\"password\":\"ValidPassword123\"}"))
                .andExpect(status().isOk())
                .andExpect(cookie().secure("SESSION", true))
                .andExpect(cookie().httpOnly("SESSION", true));
    }

    @Test void pendingCanSeeProfileButCannotUseLearningApi() throws Exception {
        mvc.perform(get("/api/students/me").with(user(pending.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(get("/api/students/me/lessons").with(user(pending.email).roles("STUDENT")))
                .andExpect(status().isForbidden());
    }

    @Test void blockingTakesEffectOnNextRequest() throws Exception {
        Cookie session = mvc.perform(post("/api/auth/login")
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"student@example.com\",\"password\":\"ValidPassword123\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("SESSION");
        mvc.perform(get("/api/auth/me").cookie(session)).andExpect(status().isOk());
        student.status = AccountStatus.BLOCKED;
        users.save(student);
        mvc.perform(get("/api/auth/me").cookie(session))
                .andExpect(status().isForbidden());
    }

    @Test void studentCannotViewOtherStudentOrChangeGroupOrRole() throws Exception {
        mvc.perform(get("/api/students/" + other.id).with(user(student.email).roles("STUDENT")))
                .andExpect(status().isForbidden());
        mvc.perform(put("/api/students/" + student.id + "/group").with(user(student.email).roles("ADMIN"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"groupCode\":\"GROUP_2\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/users/" + student.id + "/role")
                .with(user(student.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
    }

    @Test void teacherOnlySeesAssignedGroupAndNotUngroupedStudents() throws Exception {
        mvc.perform(get("/api/students/" + student.id).with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk());
        mvc.perform(get("/api/students/" + other.id).with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/students/" + pending.id + "/approve").with(user(teacher.email).roles("TEACHER"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"groupCode\":\"GROUP_2\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/students/" + pending.id + "/approve").with(user(teacher.email).roles("TEACHER"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"groupCode\":\"GROUP_1\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/students/" + pending.id).with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isForbidden());
    }

    @Test void adminCreatesTeacherAndAssignsGroupsButTeacherCannot() throws Exception {
        mvc.perform(post("/api/admin/teachers").with(user(teacher.email).roles("TEACHER"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"teach2\",\"temporaryPassword\":\"ValidPassword123\",\"fullName\":\"New Person\",\"groupCodes\":[\"GROUP_1\"]}"))
                .andExpect(status().isForbidden());
        String body = mvc.perform(post("/api/admin/teachers").with(user(admin.email).roles("ADMIN"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"teach2\",\"temporaryPassword\":\"ValidPassword123\",\"fullName\":\"New Person\",\"groupCodes\":[\"GROUP_1\"]}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.role").value("TEACHER"))
                .andReturn().getResponse().getContentAsString();
        Long id = json.readTree(body).get("id").asLong();
        User created = users.findById(id).orElseThrow();
        assertThat(created.mustChangePassword).isTrue();
        assertThat(created.passwordHash).isNotEqualTo("ValidPassword123");
        assertThat(passwords.matches("ValidPassword123", created.passwordHash)).isTrue();
        mvc.perform(get("/api/students").with(user(created.email).roles("TEACHER")))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/change-password").with(user(created.email).roles("TEACHER"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"ValidPassword123\",\"newPassword\":\"DifferentPassword123\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.mustChangePassword").value(false));
        assertThat(passwords.matches("DifferentPassword123", users.findById(id).orElseThrow().passwordHash)).isTrue();
        mvc.perform(put("/api/admin/teachers/" + id).with(user(admin.email).roles("ADMIN"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"teach3\",\"fullName\":\"Edited Teacher\",\"groupCodes\":[\"GROUP_2\"]}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.email").value("teach3"));
        assertThat(teacherGroups.findByTeacherId(id)).hasSize(1);
        mvc.perform(put("/api/admin/teachers/" + id + "/groups").with(user(admin.email).roles("ADMIN"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"groupCodes\":[\"GROUP_1\",\"GROUP_2\"]}"))
                .andExpect(status().isOk());
        assertThat(teacherGroups.findByTeacherId(id)).hasSize(2);
    }

    @Test void temporaryTeacherPasswordRequiresChangeBeforeGroupAccess() throws Exception {
        mvc.perform(post("/api/admin/teachers").with(user(admin.email).roles("ADMIN"))
                .with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"firstlogin\",\"temporaryPassword\":\"TemporaryPass123\",\"fullName\":\"First Teacher\",\"groupCodes\":[\"GROUP_1\"]}"))
                .andExpect(status().isCreated());
        Cookie session = mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"firstlogin\",\"password\":\"TemporaryPass123\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.mustChangePassword").value(true))
                .andReturn().getResponse().getCookie("SESSION");
        assertThat(session).isNotNull();
        mvc.perform(get("/api/students").cookie(session)).andExpect(status().isForbidden());
        mvc.perform(post("/api/auth/change-password").cookie(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"TemporaryPass123\",\"newPassword\":\"TemporaryPass123\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/change-password").cookie(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"TemporaryPass123\",\"newPassword\":\"PersonalPassword123\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.mustChangePassword").value(false));
        mvc.perform(get("/api/students").cookie(session)).andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"firstlogin\",\"password\":\"TemporaryPass123\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test void adminCanListUsersAndInspectTeacherAssignments() throws Exception {
        mvc.perform(get("/api/admin/users").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").with(user(admin.email).roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(5))
                .andExpect(jsonPath("$[0].passwordHash").doesNotExist());
        mvc.perform(get("/api/admin/teachers/" + teacher.id + "/groups")
                .with(user(admin.email).roles("ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.groupCodes[0]").value("GROUP_1"));
    }

    @Test void onlyAuthorizedTeacherCanWriteLessonAndStudentCanReadOwn() throws Exception {
        String date = LocalDate.now(LearningService.SCHOOL_ZONE).toString();
        String path = "/api/students/" + student.id + "/lessons/" + date;
        mvc.perform(put(path).with(user(student.email).roles("STUDENT")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(put("/api/students/" + other.id + "/lessons/" + date)
                .with(user(teacher.email).roles("TEACHER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(put(path).with(user(teacher.email).roles("TEACHER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());
        mvc.perform(put(path).with(user(teacher.email).roles("TEACHER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PARTIAL\"}"))
                .andExpect(status().isOk());
        assertThat(lessons.findByStudentIdOrderByDateDesc(student.id)).hasSize(1);
        mvc.perform(get("/api/students/me/lessons").with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].status").value("PARTIAL"));
    }

    @Test void quranProgressEnforcesStudentOwnershipAndTeacherGroup() throws Exception {
        String payload = progressBody();
        mvc.perform(post("/api/students/" + student.id + "/quran-progress")
                .with(user(student.email).roles("STUDENT")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/students/" + other.id + "/quran-progress")
                .with(user(teacher.email).roles("TEACHER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isForbidden());
        String body = mvc.perform(post("/api/students/" + student.id + "/quran-progress")
                .with(user(teacher.email).roles("TEACHER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        JsonNode created = json.readTree(body);
        mvc.perform(get("/api/students/me/quran-progress").with(user(other.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(put("/api/students/" + other.id + "/quran-progress/" + created.get("id").asLong())
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isNotFound());
    }

    @Test void privateNotesAreNotExposedToStudents() throws Exception {
        mvc.perform(post("/api/students/" + student.id + "/notes")
                .with(user(teacher.email).roles("TEACHER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"Private observation\"}"))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/students/" + student.id + "/notes")
                .with(user(student.email).roles("STUDENT"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/students/me").with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.text").doesNotExist());
    }

    @Test void statisticsRespectTeacherGroupsAndStudentOwnership() throws Exception {
        mvc.perform(get("/api/stats").with(user(teacher.email).roles("TEACHER")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalStudents").value(1))
                .andExpect(jsonPath("$.studentsPerGroup.GROUP_1").value(1))
                .andExpect(jsonPath("$.studentsPerGroup.GROUP_2").value(0));
        mvc.perform(get("/api/stats/me").with(user(student.email).roles("STUDENT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.progressEntries").value(0));
        mvc.perform(get("/api/stats").with(user(student.email).roles("STUDENT")))
                .andExpect(status().isForbidden());
    }

    @Test void adminCanMoveBlockAndActivateStudentButCannotActivateUngroupedStudent() throws Exception {
        mvc.perform(put("/api/students/" + student.id + "/group")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"groupCode\":\"GROUP_2\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.groupCode").value("GROUP_2"));
        mvc.perform(patch("/api/admin/users/" + student.id + "/status")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"BLOCKED\"}"))
                .andExpect(status().isOk());
        mvc.perform(patch("/api/admin/users/" + student.id + "/status")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isOk());
        mvc.perform(patch("/api/admin/users/" + pending.id + "/status")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ACTIVE\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test void adminRoleChangeCannotConvertStudentOrSelf() throws Exception {
        mvc.perform(patch("/api/admin/users/" + teacher.id + "/role")
                .with(user(teacher.email).roles("TEACHER")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/users/" + teacher.id + "/role")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMIN"));
        mvc.perform(patch("/api/admin/users/" + student.id + "/role")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/users/" + admin.id + "/role")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"TEACHER\"}"))
                .andExpect(status().isForbidden());
    }

    @Test void invalidIdsAndDatesReturnSafeClientErrors() throws Exception {
        mvc.perform(get("/api/students/not-an-id").with(user(admin.email).roles("ADMIN")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Invalid request"));
        mvc.perform(put("/api/students/" + student.id + "/lessons/not-a-date")
                .with(user(admin.email).roles("ADMIN")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Invalid request"));
    }

    @Test void failedLoginIsGenericAndAudited() throws Exception {
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"student@example.com\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid credentials"));
        assertThat(audit.findAll()).anyMatch(entry -> entry.action.equals("LOGIN_FAILED")
                && entry.actorId == null);
    }

    private String registerBody(String email) {
        return "{\"email\":\"" + email + "\",\"password\":\"ValidPassword123\","
                + "\"fullName\":\"New Person\"}";
    }

    private String progressBody() {
        return "{\"date\":\"" + LocalDate.now(LearningService.SCHOOL_ZONE) + "\",\"surah\":1,"
                + "\"ayahFrom\":1,\"ayahTo\":3,\"type\":\"REVISION\",\"quality\":\"GOOD\"}";
    }
}
