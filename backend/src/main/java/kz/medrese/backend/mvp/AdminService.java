package kz.medrese.backend.mvp;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AdminService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private final AuthService auth;
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final GroupRepository groups;
    private final TeacherGroupRepository teacherGroups;
    private final StudentService students;
    private final PasswordEncoder passwords;
    private final AuditService audit;
    private final JdbcTemplate jdbc;

    AdminService(AuthService auth, UserRepository users, ProfileRepository profiles, GroupRepository groups,
                 TeacherGroupRepository teacherGroups, StudentService students,
                 PasswordEncoder passwords, AuditService audit, JdbcTemplate jdbc) {
        this.auth = auth;
        this.users = users;
        this.profiles = profiles;
        this.groups = groups;
        this.teacherGroups = teacherGroups;
        this.students = students;
        this.passwords = passwords;
        this.audit = audit;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    List<ApiDtos.UserView> listUsers() {
        admin();
        return users.findAllByOrderByIdAsc().stream().map(AuthService::view).toList();
    }

    @Transactional(readOnly = true)
    ApiDtos.UserView oneUser(Long id) {
        admin();
        return AuthService.view(users.findById(id).orElseThrow(ApiFailure::missing));
    }

    @Transactional(readOnly = true)
    Set<String> teacherGroups(Long teacherId) {
        admin();
        User teacher = users.findById(teacherId).orElseThrow(ApiFailure::missing);
        if (teacher.role != Role.TEACHER) throw ApiFailure.invalid("User is not a teacher");
        return this.teacherGroups.findByTeacherId(teacherId).stream()
                .map(assignment -> groups.findById(assignment.groupId).orElseThrow(ApiFailure::missing).code)
                .collect(Collectors.toSet());
    }

    private User admin() {
        User actor = auth.current();
        if (actor.role != Role.ADMIN || actor.status != AccountStatus.ACTIVE) throw ApiFailure.forbidden();
        return actor;
    }

    @Transactional(readOnly = true)
    ApiDtos.RecoveryContact recoveryContact(Long teacherId) {
        admin();
        User teacher = users.findById(teacherId).orElseThrow(ApiFailure::missing);
        if (teacher.role != Role.TEACHER) throw ApiFailure.invalid("User is not a teacher");
        return new ApiDtos.RecoveryContact(teacher.recoveryEmail, teacher.recoveryPhone);
    }

    @Transactional
    ApiDtos.RecoveryContact setRecoveryContact(Long teacherId, ApiDtos.RecoveryContact input) {
        User actor = admin();
        User teacher = users.findById(teacherId).orElseThrow(ApiFailure::missing);
        if (teacher.role != Role.TEACHER) throw ApiFailure.invalid("User is not a teacher");
        String email = input.email() == null || input.email().isBlank() ? null : AuthService.normalizeEmail(input.email());
        String phone = input.phone() == null || input.phone().isBlank() ? null : input.phone().trim();
        if (email != null && !email.equals(teacher.recoveryEmail) && users.existsByRecoveryEmail(email))
            throw ApiFailure.conflict("Recovery email is already assigned");
        if (email != null && !email.equals(teacher.email) && users.existsByEmail(email))
            throw ApiFailure.conflict("Recovery email is already a login");
        if (phone != null && !phone.equals(teacher.recoveryPhone) && users.existsByRecoveryPhone(phone))
            throw ApiFailure.conflict("Recovery phone is already assigned");
        teacher.recoveryEmail = email;
        teacher.recoveryPhone = phone;
        users.save(teacher);
        audit.record(actor.id, "RECOVERY_CONTACT_UPDATED", "USER", teacher.id);
        return new ApiDtos.RecoveryContact(email, phone);
    }

    @Transactional
    ApiDtos.TeacherCredential createTeacher(ApiDtos.TeacherCreate input) {
        User actor = admin();
        String username = validUsername(input.username());
        if (users.existsByEmail(username)) throw ApiFailure.conflict("Username is already registered");
        validateCodes(input.groupCodes());
        String temporaryPassword = input.temporaryPassword() == null || input.temporaryPassword().isBlank()
                ? generateTemporaryPassword() : input.temporaryPassword();
        User teacher = new User();
        teacher.email = username;
        teacher.fullName = input.fullName().trim();
        teacher.passwordHash = passwords.encode(temporaryPassword);
        teacher.mustChangePassword = true;
        teacher.role = Role.TEACHER;
        teacher.status = AccountStatus.ACTIVE;
        users.save(teacher);
        saveGroups(teacher.id, input.groupCodes());
        audit.record(actor.id, "USER_CREATED", "USER", teacher.id);
        return credential(teacher, temporaryPassword);
    }

    @Transactional
    ApiDtos.TeacherCredential issueTemporaryPassword(Long teacherId) {
        User actor = admin();
        User teacher = users.findById(teacherId).orElseThrow(ApiFailure::missing);
        if (teacher.role != Role.TEACHER) throw ApiFailure.invalid("User is not a teacher");
        String temporaryPassword = generateTemporaryPassword();
        teacher.passwordHash = passwords.encode(temporaryPassword);
        teacher.mustChangePassword = true;
        users.save(teacher);
        audit.record(actor.id, "TEACHER_TEMPORARY_PASSWORD_ISSUED", "USER", teacher.id);
        return credential(teacher, temporaryPassword);
    }

    private static String generateTemporaryPassword() {
        byte[] random = new byte[18];
        RANDOM.nextBytes(random);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(random);
    }

    private static ApiDtos.TeacherCredential credential(User teacher, String temporaryPassword) {
        return new ApiDtos.TeacherCredential(teacher.id, teacher.email, teacher.fullName, teacher.role,
                teacher.status, teacher.mustChangePassword, teacher.createdAt, teacher.updatedAt, temporaryPassword);
    }

    @Transactional
    ApiDtos.UserView editTeacher(Long id, ApiDtos.TeacherEdit input) {
        User actor = admin();
        User teacher = users.findById(id).orElseThrow(ApiFailure::missing);
        if (teacher.role != Role.TEACHER) throw ApiFailure.invalid("User is not a teacher");
        String username = AuthService.normalizeLogin(input.username());
        if (!teacher.email.equals(username)) {
            username = validUsername(username);
            if (users.existsByEmail(username)) throw ApiFailure.conflict("Username is already registered");
        }
        validateCodes(input.groupCodes());
        teacher.email = username;
        teacher.fullName = input.fullName().trim();
        users.save(teacher);
        teacherGroups.deleteByTeacherId(id);
        teacherGroups.flush();
        saveGroups(id, input.groupCodes());
        audit.record(actor.id, "TEACHER_UPDATED", "USER", id);
        return AuthService.view(teacher);
    }

    private static String validUsername(String value) {
        String username = AuthService.normalizeLogin(value);
        if (!username.matches("[a-z0-9][a-z0-9._-]{2,63}")) throw ApiFailure.invalid("Invalid username");
        return username;
    }

    @Transactional
    void deleteTeacher(Long teacherId) {
        User actor = admin();
        User teacher = users.lockById(teacherId).orElseThrow(ApiFailure::missing);
        if (teacher.role != Role.TEACHER) throw ApiFailure.invalid("User is not a teacher");

        jdbc.update("DELETE FROM medrese.spring_session WHERE principal_name = ?", teacher.email);
        jdbc.update("DELETE FROM medrese.ai_pending_actions WHERE owner_id = ?", teacherId);
        jdbc.update("DELETE FROM medrese.ai_conversations WHERE owner_id = ?", teacherId);
        jdbc.update("DELETE FROM medrese.teacher_groups WHERE teacher_id = ?", teacherId);
        // Foreign keys remove credentials and avatars, and detach the deleted author from school records.
        users.delete(teacher);
        users.flush();
        audit.record(actor.id, "TEACHER_DELETED", "USER", teacherId);
    }

    private static void validateCodes(Set<String> codes) {
        if (codes.stream().anyMatch(code -> code == null || (!code.equals("GROUP_1") && !code.equals("GROUP_2"))))
            throw ApiFailure.invalid("Unknown group");
    }

    private void saveGroups(Long id, Set<String> codes) {
        for (String code : codes) {
            TeacherGroup assignment = new TeacherGroup();
            assignment.teacherId = id;
            assignment.groupId = students.group(code).id;
            teacherGroups.save(assignment);
        }
    }

    @Transactional
    Set<String> assignTeacherGroups(Long teacherId, ApiDtos.TeacherGroups input) {
        User actor = admin();
        User teacher = users.findById(teacherId).orElseThrow(ApiFailure::missing);
        if (teacher.role != Role.TEACHER) throw ApiFailure.invalid("User is not a teacher");
        Set<String> codes = input.groupCodes();
        if (codes.stream().anyMatch(code -> code == null || (!code.equals("GROUP_1") && !code.equals("GROUP_2")))) {
            throw ApiFailure.invalid("Unknown group");
        }
        teacherGroups.deleteByTeacherId(teacherId);
        teacherGroups.flush();
        for (String code : codes) {
            TeacherGroup assignment = new TeacherGroup();
            assignment.teacherId = teacherId;
            assignment.groupId = students.group(code).id;
            teacherGroups.save(assignment);
        }
        audit.record(actor.id, "GROUP_CHANGED", "USER", teacherId);
        return codes;
    }

    @Transactional
    ApiDtos.UserView setStatus(Long userId, ApiDtos.StatusChange input) {
        User actor = admin();
        User user = users.findById(userId).orElseThrow(ApiFailure::missing);
        if (actor.id.equals(user.id)) throw ApiFailure.forbidden();
        if (input.status() == AccountStatus.PENDING) throw ApiFailure.invalid("Cannot set pending status");
        if (user.role == Role.STUDENT && input.status() == AccountStatus.ACTIVE &&
                profiles.findByUserId(userId).orElseThrow(ApiFailure::missing).groupId == null) {
            throw ApiFailure.invalid("Student needs a group before activation");
        }
        if (user.status != input.status()) {
            user.status = input.status();
            users.save(user);
            audit.record(actor.id, user.status == AccountStatus.BLOCKED ? "USER_BLOCKED" : "USER_ACTIVATED",
                    "USER", userId);
        }
        return AuthService.view(user);
    }

    @Transactional
    ApiDtos.UserView setRole(Long userId, ApiDtos.RoleChange input) {
        User actor = admin();
        User user = users.findById(userId).orElseThrow(ApiFailure::missing);
        if (actor.id.equals(user.id) || user.role == Role.STUDENT || input.role() == Role.STUDENT) {
            throw ApiFailure.forbidden();
        }
        if (user.role != input.role()) {
            user.role = input.role();
            users.save(user);
            audit.record(actor.id, "ROLE_CHANGED", "USER", userId);
        }
        return AuthService.view(user);
    }
}
