package kz.medrese.backend.mvp;

import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
class TeacherProfileService {
    private final AuthService auth;
    private final TeacherGroupRepository assignments;
    private final GroupRepository groups;
    private final TeacherAvatarRepository avatars;
    private final AuditService audit;
    private final UserRepository users;

    TeacherProfileService(AuthService auth, TeacherGroupRepository assignments, GroupRepository groups,
                          TeacherAvatarRepository avatars, AuditService audit, UserRepository users) {
        this.auth = auth;
        this.assignments = assignments;
        this.groups = groups;
        this.avatars = avatars;
        this.audit = audit;
        this.users = users;
    }

    @Transactional(readOnly = true)
    TeacherProfileDtos.ProfileView profile() { return view(currentTeacher()); }

    @Transactional
    TeacherProfileDtos.ProfileView update(ApiDtos.TeacherProfileUpdate input) {
        User teacher = currentTeacher();
        String fullName = input.fullName().trim();
        if (fullName.length() < 2) throw ApiFailure.invalid("Invalid full name");
        String email = input.email() == null || input.email().isBlank()
                ? null : AuthService.normalizeEmail(input.email());
        String phone = input.phone() == null || input.phone().isBlank() ? null : input.phone().trim();
        if (email != null && !email.equals(teacher.recoveryEmail) && users.existsByRecoveryEmail(email))
            throw ApiFailure.conflict("Recovery email is already assigned");
        if (email != null && !email.equals(teacher.email) && users.existsByEmail(email))
            throw ApiFailure.conflict("Recovery email is already a login");
        if (phone != null && !phone.equals(teacher.recoveryPhone) && users.existsByRecoveryPhone(phone))
            throw ApiFailure.conflict("Recovery phone is already assigned");
        teacher.fullName = fullName;
        teacher.recoveryEmail = email;
        teacher.recoveryPhone = phone;
        users.save(teacher);
        audit.record(teacher.id, "TEACHER_PROFILE_UPDATED", "USER", teacher.id);
        return view(teacher);
    }

    @Transactional
    TeacherProfileDtos.ProfileView upload(MultipartFile file) {
        User teacher = currentTeacher();
        TeacherAvatarImages.ValidatedImage image = TeacherAvatarImages.validate(file);
        TeacherAvatar avatar = avatars.findById(teacher.id).orElseGet(TeacherAvatar::new);
        avatar.teacherId = teacher.id;
        avatar.imageData = image.bytes();
        avatar.contentType = image.contentType();
        avatar.updatedAt = Instant.now();
        avatars.save(avatar);
        audit.record(teacher.id, "TEACHER_AVATAR_UPDATED", "USER", teacher.id);
        return view(teacher);
    }

    @Transactional
    TeacherProfileDtos.ProfileView delete() {
        User teacher = currentTeacher();
        avatars.findById(teacher.id).ifPresent(avatars::delete);
        audit.record(teacher.id, "TEACHER_AVATAR_DELETED", "USER", teacher.id);
        return view(teacher);
    }

    @Transactional(readOnly = true)
    TeacherAvatarImages.ValidatedImage avatar() {
        TeacherAvatar avatar = avatars.findById(currentTeacher().id).orElseThrow(ApiFailure::missing);
        return new TeacherAvatarImages.ValidatedImage(avatar.imageData, avatar.contentType);
    }

    private User currentTeacher() {
        User user = auth.current();
        if (user.role != Role.TEACHER || user.status != AccountStatus.ACTIVE || user.mustChangePassword)
            throw ApiFailure.forbidden();
        return user;
    }

    private TeacherProfileDtos.ProfileView view(User teacher) {
        List<Long> ids = assignments.findByTeacherId(teacher.id).stream().map(item -> item.groupId).distinct().toList();
        List<String> codes = groups.findAllById(ids).stream().map(group -> group.code).sorted().toList();
        long studentCount = ids.isEmpty() ? 0 : avatars.countStudents(ids, Role.STUDENT, AccountStatus.ACTIVE);
        String avatarUrl = avatars.findUpdatedAtByTeacherId(teacher.id).map(updatedAt ->
                "/api/teacher/profile/avatar?v=" + updatedAt.toEpochMilli()).orElse(null);
        String email = teacher.recoveryEmail != null ? teacher.recoveryEmail
                : teacher.email.contains("@") ? teacher.email : null;
        return new TeacherProfileDtos.ProfileView(teacher.id, teacher.fullName, teacher.role, teacher.email,
                email, teacher.recoveryPhone, codes, studentCount, avatarUrl);
    }
}
