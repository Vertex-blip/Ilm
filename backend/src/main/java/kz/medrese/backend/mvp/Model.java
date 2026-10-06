package kz.medrese.backend.mvp;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

enum Role { ADMIN, TEACHER, STUDENT }
enum AccountStatus { PENDING, ACTIVE, BLOCKED }
enum LessonStatus { COMPLETED, PARTIAL, NOT_COMPLETED, ABSENT }
enum ProgressType { NEW_MEMORIZATION, REVISION }
enum ProgressQuality { EXCELLENT, GOOD, NEEDS_WORK }
enum StudyPlanStatus { ACTIVE, COMPLETED, CANCELLED }

@MappedSuperclass
abstract class TimedEntity {
    @Column(name = "created_at", nullable = false, updatable = false)
    Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    Instant updatedAt;
    @PrePersist void createTimestamp() { createdAt = updatedAt = Instant.now(); }
    @PreUpdate void updateTimestamp() { updatedAt = Instant.now(); }
}

@Entity @Table(name = "users", schema = "medrese")
class User extends TimedEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(nullable = false, unique = true) String email;
    @Column(name = "password_hash", nullable = false) String passwordHash;
    @Column(name = "full_name", nullable = false) String fullName;
    @Column(name = "must_change_password", nullable = false) boolean mustChangePassword;
    @Column(name = "recovery_email") String recoveryEmail;
    @Column(name = "recovery_phone") String recoveryPhone;
    @Enumerated(EnumType.STRING) @Column(nullable = false) Role role;
    @Enumerated(EnumType.STRING) @Column(nullable = false) AccountStatus status;
}

@Entity @Table(name = "password_reset_tokens", schema = "medrese")
class PasswordResetToken {
    @Id @Column(name = "token_hash", length = 64) String tokenHash;
    @Column(name = "user_id", nullable = false) Long userId;
    @Column(name = "expires_at", nullable = false) Instant expiresAt;
    @Column(name = "consumed_at") Instant consumedAt;
    @Column(name = "created_at", nullable = false) Instant createdAt;
}

@Entity @Table(name = "student_groups", schema = "medrese")
class StudentGroup {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(nullable = false, unique = true) String code;
}

@Entity @Table(name = "student_profiles", schema = "medrese")
class StudentProfile extends TimedEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "user_id", nullable = false, unique = true) Long userId;
    @Column(name = "group_id") Long groupId;
    @Column(name = "memorized_juz", nullable = false) int memorizedJuz;
    @Column(name = "reinforced_juz", nullable = false) int reinforcedJuz;
    @Column(name = "needs_revision_juz", nullable = false) int needsRevisionJuz;
    @Column(name = "target_years") Integer targetYears;
    @Column(name = "photo_data") byte[] photoData;
    @Column(name = "photo_content_type") String photoContentType;
}

@Entity @Table(name = "teacher_groups", schema = "medrese")
class TeacherGroup {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "teacher_id", nullable = false) Long teacherId;
    @Column(name = "group_id", nullable = false) Long groupId;
}

@Entity @Table(name = "daily_lessons", schema = "medrese")
class DailyLesson extends TimedEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "student_id", nullable = false) Long studentId;
    @Column(name = "lesson_date", nullable = false) LocalDate date;
    @Enumerated(EnumType.STRING) @Column(nullable = false) LessonStatus status;
    @Column(name = "teacher_note") String teacherNote;
    @Column(name = "recorded_by", nullable = false) Long recordedBy;
}

@Entity @Table(name = "quran_progress", schema = "medrese")
class QuranProgress extends TimedEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "student_id", nullable = false) Long studentId;
    @Column(name = "progress_date", nullable = false) LocalDate date;
    @Column(nullable = false) int surah;
    @Column(name = "ayah_from", nullable = false) int ayahFrom;
    @Column(name = "ayah_to", nullable = false) int ayahTo;
    @Column(name = "page_from") Integer pageFrom;
    @Column(name = "page_to") Integer pageTo;
    @Column(name = "page_numbers", length = 2415) String pageNumbers;
    @Column(name = "submitted_page_count", precision = 4, scale = 1) BigDecimal submittedPageCount;
    @Column(name = "whole_surah", nullable = false) boolean wholeSurah;
    Integer juz;
    @Enumerated(EnumType.STRING) @Column(name = "progress_type", nullable = false) ProgressType type;
    @Enumerated(EnumType.STRING) @Column(nullable = false) ProgressQuality quality;
    String note;
    @Column(name = "recorded_by", nullable = false) Long recordedBy;
}

@Entity @Table(name = "student_tasks", schema = "medrese")
class StudentTask extends TimedEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "student_id", nullable = false) Long studentId;
    @Enumerated(EnumType.STRING) @Column(name = "task_type", nullable = false) ProgressType type;
    @Column(name = "page_from", nullable = false) int pageFrom;
    @Column(name = "page_to", nullable = false) int pageTo;
    @Column(name = "due_date", nullable = false) LocalDate dueDate;
    String note;
    @Column(nullable = false) boolean completed;
    @Column(name = "assigned_by", nullable = false) Long assignedBy;
}

@Entity @Table(name = "teacher_notes", schema = "medrese")
class TeacherNote {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "student_id", nullable = false) Long studentId;
    @Column(name = "author_id", nullable = false) Long authorId;
    @Column(name = "note_text", nullable = false) String text;
    @Column(name = "created_at", nullable = false) Instant createdAt;
    @PrePersist void created() { createdAt = Instant.now(); }
}

@Entity @Table(name = "audit_logs", schema = "medrese")
class AuditLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "actor_id") Long actorId;
    @Column(nullable = false) String action;
    @Column(name = "target_type") String targetType;
    @Column(name = "target_id") Long targetId;
    @Column(name = "occurred_at", nullable = false) Instant occurredAt;
    @PrePersist void occurred() { occurredAt = Instant.now(); }
}

@Entity @Table(name = "study_plans", schema = "medrese")
class StudyPlan extends TimedEntity {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "student_id", nullable = false) Long studentId;
    @Enumerated(EnumType.STRING) @Column(name = "plan_type", nullable = false) ProgressType type;
    @Column(name = "page_from", nullable = false) int pageFrom;
    @Column(name = "page_to", nullable = false) int pageTo;
    @Column(name = "start_date", nullable = false) LocalDate startDate;
    @Column(name = "deadline", nullable = false) LocalDate deadline;
    @Column(name = "rest_days", nullable = false) String restDays;
    @Enumerated(EnumType.STRING) @Column(nullable = false) StudyPlanStatus status;
    @Column(name = "created_by", nullable = false) Long createdBy;
}

@Entity @Table(name = "study_plan_items", schema = "medrese")
class StudyPlanItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "plan_id", nullable = false) Long planId;
    @Column(name = "due_date", nullable = false) LocalDate dueDate;
    @Column(name = "page_from", nullable = false) int pageFrom;
    @Column(name = "page_to", nullable = false) int pageTo;
    @Column(name = "task_id") Long taskId;
    @Column(nullable = false) boolean completed;
}

@Entity @Table(name = "ai_action_audit", schema = "medrese")
class AiActionAudit {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "actor_id", nullable = false) Long actorId;
    @Column(name = "request_id", nullable = false, length = 64) String requestId;
    @Column(name = "tool_name", nullable = false, length = 80) String toolName;
    @Column(name = "target_type", length = 30) String targetType;
    @Column(name = "target_id") Long targetId;
    @Column(nullable = false, length = 20) String status;
    @Column(name = "result_summary", length = 1000) String resultSummary;
    @Column(name = "occurred_at", nullable = false) Instant occurredAt;
    @PrePersist void occurred() { occurredAt = Instant.now(); }
}
