package kz.medrese.backend.mvp;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StudentService {
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final GroupRepository groups;
    private final TeacherGroupRepository teacherGroups;
    private final LessonRepository lessons;
    private final ProgressRepository progress;
    private final NoteRepository notes;
    private final TaskRepository tasks;
    private final AuditRepository auditLogs;
    private final AuthService auth;
    private final AuditService audit;

    StudentService(UserRepository users, ProfileRepository profiles, GroupRepository groups,
                   TeacherGroupRepository teacherGroups, LessonRepository lessons,
                   ProgressRepository progress, NoteRepository notes, TaskRepository tasks,
                   AuditRepository auditLogs,
                   AuthService auth, AuditService audit) {
        this.users = users;
        this.profiles = profiles;
        this.groups = groups;
        this.teacherGroups = teacherGroups;
        this.lessons = lessons;
        this.progress = progress;
        this.notes = notes;
        this.tasks = tasks;
        this.auditLogs = auditLogs;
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
        List<User> studentUsers = users.findByRoleOrderByIdAsc(Role.STUDENT);
        List<Long> ids = studentUsers.stream().map(user -> user.id).toList();
        Map<Long, StudentProfile> profileByUser = profiles.findByUserIdIn(ids).stream()
                .collect(Collectors.toMap(profile -> profile.userId, Function.identity()));
        Map<Long, String> groupById = groups.findAll().stream()
                .collect(Collectors.toMap(group -> group.id, group -> group.code));
        return studentUsers.stream().map(student -> {
            StudentProfile studentProfile = profileByUser.get(student.id);
            if (studentProfile == null) throw ApiFailure.missing();
            String groupCode = studentProfile.groupId == null ? null : groupById.get(studentProfile.groupId);
            return view(student, studentProfile, groupCode);
        }).toList();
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
        return profile;
    }

    @Transactional
    ApiDtos.StudentView approve(Long studentId, ApiDtos.GroupChange input) {
        User actor = auth.current();
        requireStaff(actor);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        if (student.role != Role.STUDENT) throw ApiFailure.missing();
        if (student.status != AccountStatus.PENDING) throw ApiFailure.conflict("Student is not pending");
        StudentGroup group = group(input.groupCode());
        StudentProfile profile = profile(studentId);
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
        if (!group.id.equals(profile.groupId)) {
            profile.groupId = group.id;
            profiles.save(profile);
            audit.record(actor.id, "GROUP_CHANGED", "USER", studentId);
        }
        return view(student, profile);
    }

    @Transactional
    ApiDtos.StudentView edit(Long studentId, ApiDtos.StudentEdit input) {
        User actor = auth.current();
        StudentProfile profile = authorize(studentId);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        student.fullName = input.fullName().trim();
        profile.memorizedJuz = input.memorizedJuz();
        users.save(student);
        profiles.save(profile);
        audit.record(actor.id, "STUDENT_UPDATED", "USER", studentId);
        return view(student, profile);
    }

    @Transactional
    void delete(Long studentId) {
        User actor = auth.current();
        authorize(studentId);
        tasks.deleteByStudentId(studentId);
        notes.deleteByStudentId(studentId);
        progress.deleteByStudentId(studentId);
        lessons.deleteByStudentId(studentId);
        profiles.deleteByUserId(studentId);
        auditLogs.clearActor(studentId);
        users.deleteById(studentId);
        audit.record(actor.id, "STUDENT_DELETED", "USER", studentId);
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
        return view(user, profile, group);
    }

    private ApiDtos.StudentView view(User user, StudentProfile profile, String group) {
        return new ApiDtos.StudentView(user.id, user.email, user.fullName, user.status,
                group, profile.memorizedJuz, profile.createdAt, profile.updatedAt);
    }
}
