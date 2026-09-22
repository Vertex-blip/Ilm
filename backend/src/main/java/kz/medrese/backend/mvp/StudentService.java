package kz.medrese.backend.mvp;

import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StudentService {
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final GroupRepository groups;
    private final TeacherGroupRepository teacherGroups;
    private final AuthService auth;
    private final AuditService audit;

    StudentService(UserRepository users, ProfileRepository profiles, GroupRepository groups,
                   TeacherGroupRepository teacherGroups, AuthService auth, AuditService audit) {
        this.users = users;
        this.profiles = profiles;
        this.groups = groups;
        this.teacherGroups = teacherGroups;
        this.auth = auth;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    ApiDtos.StudentView own() {
        User actor = auth.current();
        if (actor.role != Role.STUDENT) throw ApiFailure.forbidden();
        return view(actor, profile(actor.id));
    }

    @Transactional(readOnly = true)
    List<ApiDtos.StudentView> list() {
        User actor = auth.current();
        requireStaff(actor);
        return users.findByRoleOrderByIdAsc(Role.STUDENT).stream()
                .filter(student -> allowed(actor, profile(student.id)))
                .map(student -> view(student, profile(student.id))).toList();
    }

    @Transactional(readOnly = true)
    ApiDtos.StudentView one(Long id) {
        StudentProfile profile = authorize(id);
        return view(users.findById(id).orElseThrow(ApiFailure::missing), profile);
    }

    @Transactional(readOnly = true)
    StudentProfile authorize(Long studentId) {
        User actor = auth.current();
        requireStaff(actor);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        if (student.role != Role.STUDENT) throw ApiFailure.missing();
        StudentProfile profile = profile(studentId);
        if (!allowed(actor, profile)) throw ApiFailure.forbidden();
        return profile;
    }

    private boolean allowed(User actor, StudentProfile profile) {
        return actor.role == Role.ADMIN ||
                (actor.role == Role.TEACHER && profile.groupId != null &&
                        teacherGroups.existsByTeacherIdAndGroupId(actor.id, profile.groupId));
    }

    @Transactional
    ApiDtos.StudentView approve(Long studentId, ApiDtos.GroupChange input) {
        User actor = auth.current();
        requireStaff(actor);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        if (student.role != Role.STUDENT) throw ApiFailure.missing();
        if (student.status != AccountStatus.PENDING) throw ApiFailure.conflict("Student is not pending");
        StudentGroup group = group(input.groupCode());
        requireGroupAccess(actor, group.id);
        StudentProfile profile = profile(studentId);
        if (!allowed(actor, profile)) throw ApiFailure.forbidden();
        profile.groupId = group.id;
        student.status = AccountStatus.ACTIVE;
        profiles.save(profile);
        users.save(student);
        audit.record(actor.id, "STUDENT_APPROVED", "USER", studentId);
        audit.record(actor.id, "GROUP_CHANGED", "USER", studentId);
        return view(student, profile);
    }

    @Transactional
    ApiDtos.StudentView move(Long studentId, ApiDtos.GroupChange input) {
        User actor = auth.current();
        StudentProfile profile = authorize(studentId);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        if (student.status == AccountStatus.PENDING) throw ApiFailure.conflict("Approve the student first");
        StudentGroup group = group(input.groupCode());
        requireGroupAccess(actor, group.id);
        if (!group.id.equals(profile.groupId)) {
            profile.groupId = group.id;
            profiles.save(profile);
            audit.record(actor.id, "GROUP_CHANGED", "USER", studentId);
        }
        return view(student, profile);
    }

    StudentProfile profile(Long userId) {
        return profiles.findByUserId(userId).orElseThrow(ApiFailure::missing);
    }

    StudentGroup group(String code) {
        if (code == null || (!code.equals("GROUP_1") && !code.equals("GROUP_2"))) {
            throw ApiFailure.invalid("Unknown group");
        }
        return groups.findByCode(code).orElseThrow(ApiFailure::missing);
    }

    void requireGroupAccess(User actor, Long groupId) {
        if (actor.role != Role.ADMIN && !teacherGroups.existsByTeacherIdAndGroupId(actor.id, groupId)) {
            throw ApiFailure.forbidden();
        }
    }

    static void requireStaff(User actor) {
        if (actor.status != AccountStatus.ACTIVE || (actor.role != Role.TEACHER && actor.role != Role.ADMIN)) {
            throw ApiFailure.forbidden();
        }
    }

    private ApiDtos.StudentView view(User user, StudentProfile profile) {
        String group = profile.groupId == null ? null : groups.findById(profile.groupId)
                .orElseThrow(ApiFailure::missing).code;
        return new ApiDtos.StudentView(user.id, user.email, user.fullName, user.status,
                group, profile.createdAt, profile.updatedAt);
    }
}
