package kz.medrese.backend.mvp;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.multipart.MultipartFile;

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
    private final PasswordEncoder passwords;

    private static final long MAX_PHOTO_BYTES = 2L * 1024 * 1024;
    private static final Set<String> PHOTO_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    StudentService(UserRepository users, ProfileRepository profiles, GroupRepository groups,
                   TeacherGroupRepository teacherGroups, LessonRepository lessons,
                   ProgressRepository progress, NoteRepository notes, TaskRepository tasks,
                   AuditRepository auditLogs,
                   AuthService auth, AuditService audit, PasswordEncoder passwords) {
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
        this.passwords = passwords;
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
        Set<Long> assigned = teacherGroups.findByTeacherId(actor.id).stream()
                .map(assignment -> assignment.groupId).collect(Collectors.toSet());
        return studentUsers.stream().filter(student -> {
            if (actor.role == Role.ADMIN) return true;
            StudentProfile profile = profileByUser.get(student.id);
            return profile != null && (assigned.contains(profile.groupId)
                    || (profile.groupId == null && student.status == AccountStatus.PENDING && !assigned.isEmpty()));
        }).map(student -> {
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

    @Transactional
    ApiDtos.StudentView create(ApiDtos.StudentCreate input) {
        User actor = auth.current();
        requireStaff(actor);
        validateBreakdown(input.memorizedJuz(), input.reinforcedJuz(), input.needsRevisionJuz());
        StudentGroup studentGroup = group(input.groupCode());
        requireGroupAccess(actor, studentGroup.id);

        User student = new User();
        student.email = "student-" + UUID.randomUUID() + "@ilm.invalid";
        student.passwordHash = passwords.encode(UUID.randomUUID().toString());
        student.fullName = input.fullName().trim();
        student.mustChangePassword = false;
        student.role = Role.STUDENT;
        student.status = AccountStatus.ACTIVE;
        users.save(student);

        StudentProfile profile = new StudentProfile();
        profile.userId = student.id;
        profile.groupId = studentGroup.id;
        profile.memorizedJuz = input.memorizedJuz();
        profile.reinforcedJuz = input.reinforcedJuz();
        profile.needsRevisionJuz = input.needsRevisionJuz();
        profile.targetYears = input.targetYears();
        profiles.save(profile);
        audit.record(actor.id, "STUDENT_CREATED", "USER", student.id);
        return view(student, profile);
    }

    @Transactional(readOnly = true)
    StudentProfile authorize(Long studentId) {
        User actor = auth.current();
        requireStaff(actor);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        if (student.role != Role.STUDENT) throw ApiFailure.missing();
        StudentProfile profile = profile(studentId);
        if (actor.role != Role.ADMIN) {
            if (profile.groupId == null && student.status == AccountStatus.PENDING) {
                if (!teacherGroups.existsByTeacherId(actor.id)) throw ApiFailure.forbidden();
            } else {
                requireGroupAccess(actor, profile.groupId);
            }
        }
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
        requireGroupAccess(actor, group.id);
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
        requireGroupAccess(actor, group.id);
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
        validateBreakdown(input.memorizedJuz(), input.reinforcedJuz(), input.needsRevisionJuz());
        student.fullName = input.fullName().trim();
        profile.memorizedJuz = input.memorizedJuz();
        profile.reinforcedJuz = input.reinforcedJuz();
        profile.needsRevisionJuz = input.needsRevisionJuz();
        profile.targetYears = input.targetYears();
        users.save(student);
        profiles.save(profile);
        audit.record(actor.id, "STUDENT_UPDATED", "USER", studentId);
        return view(student, profile);
    }

    @Transactional
    ApiDtos.StudentView uploadPhoto(Long studentId, MultipartFile file) {
        User actor = auth.current();
        StudentProfile profile = authorize(studentId);
        if (file == null || file.isEmpty()) throw ApiFailure.invalid("Photo is required");
        if (file.getSize() > MAX_PHOTO_BYTES || !PHOTO_TYPES.contains(file.getContentType())) {
            throw ApiFailure.invalid("Use a JPEG, PNG, or WebP photo no larger than 2 MB");
        }
        try {
            profile.photoData = file.getBytes();
        } catch (java.io.IOException exception) {
            throw ApiFailure.invalid("Could not read the photo");
        }
        profile.photoContentType = file.getContentType();
        profiles.save(profile);
        audit.record(actor.id, "STUDENT_PHOTO_UPDATED", "USER", studentId);
        return view(users.findById(studentId).orElseThrow(ApiFailure::missing), profile);
    }

    @Transactional(readOnly = true)
    ResponseEntity<byte[]> photo(Long studentId) {
        User actor = auth.current();
        if (actor.role == Role.STUDENT) {
            if (!actor.id.equals(studentId)) throw ApiFailure.forbidden();
        } else {
            authorize(studentId);
        }
        StudentProfile profile = profile(studentId);
        if (profile.photoData == null || profile.photoContentType == null) throw ApiFailure.missing();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(profile.photoContentType))
                .cacheControl(CacheControl.noStore())
                .body(profile.photoData);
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

    private static void validateBreakdown(int memorizedJuz, int reinforcedJuz, int needsRevisionJuz) {
        if (reinforcedJuz + needsRevisionJuz > memorizedJuz) {
            throw ApiFailure.invalid("Reinforced and revision Juz cannot exceed memorized Juz");
        }
    }

    private ApiDtos.StudentView view(User user, StudentProfile profile) {
        String group = profile.groupId == null ? null : groups.findById(profile.groupId)
                .orElseThrow(ApiFailure::missing).code;
        return view(user, profile, group);
    }

    private ApiDtos.StudentView view(User user, StudentProfile profile, String group) {
        return new ApiDtos.StudentView(user.id, user.email, user.fullName, user.status,
                group, profile.memorizedJuz, profile.reinforcedJuz, profile.needsRevisionJuz,
                profile.targetYears, profile.photoData != null, profile.createdAt, profile.updatedAt);
    }
}
