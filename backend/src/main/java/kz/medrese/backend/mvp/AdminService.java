package kz.medrese.backend.mvp;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AdminService {
    private final AuthService auth;
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final GroupRepository groups;
    private final TeacherGroupRepository teacherGroups;
    private final StudentService students;
    private final PasswordEncoder passwords;
    private final AuditService audit;

    AdminService(AuthService auth, UserRepository users, ProfileRepository profiles, GroupRepository groups,
                 TeacherGroupRepository teacherGroups, StudentService students,
                 PasswordEncoder passwords, AuditService audit) {
        this.auth = auth;
        this.users = users;
        this.profiles = profiles;
        this.groups = groups;
        this.teacherGroups = teacherGroups;
        this.students = students;
        this.passwords = passwords;
        this.audit = audit;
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

    @Transactional
    ApiDtos.UserView createTeacher(ApiDtos.Register input) {
        User actor = admin();
        String email = AuthService.normalizeEmail(input.email());
        if (users.existsByEmail(email)) throw ApiFailure.conflict("Email is already registered");
        if (input.fullName().trim().length() < 2) throw ApiFailure.invalid("Invalid full name");
        User teacher = new User();
        teacher.email = email;
        teacher.passwordHash = passwords.encode(input.password());
        teacher.fullName = input.fullName().trim();
        teacher.role = Role.TEACHER;
        teacher.status = AccountStatus.ACTIVE;
        users.save(teacher);
        audit.record(actor.id, "USER_CREATED", "USER", teacher.id);
        return AuthService.view(teacher);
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
