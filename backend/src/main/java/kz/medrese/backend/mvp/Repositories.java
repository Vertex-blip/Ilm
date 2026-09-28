package kz.medrese.backend.mvp;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;

interface UserRepository extends JpaRepository<User, Long> {
    List<User> findAllByOrderByIdAsc();
    Optional<User> findByEmail(String email);
    Optional<User> findByRecoveryEmail(String recoveryEmail);
    Optional<User> findByRecoveryPhone(String recoveryPhone);
    boolean existsByRecoveryEmail(String recoveryEmail);
    boolean existsByRecoveryPhone(String recoveryPhone);
    boolean existsByEmail(String email);
    long countByRole(Role role);
    long countByRoleAndStatus(Role role, AccountStatus status);
    List<User> findByRoleOrderByIdAsc(Role role);
}

interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from PasswordResetToken t where t.tokenHash = :hash")
    Optional<PasswordResetToken> lockByHash(@Param("hash") String hash);
    void deleteByUserId(Long userId);
}

interface GroupRepository extends JpaRepository<StudentGroup, Long> {
    Optional<StudentGroup> findByCode(String code);
}

interface ProfileRepository extends JpaRepository<StudentProfile, Long> {
    Optional<StudentProfile> findByUserId(Long userId);
    List<StudentProfile> findByGroupId(Long groupId);
    long countByGroupId(Long groupId);
    void deleteByUserId(Long userId);
    List<StudentProfile> findByUserIdIn(List<Long> userIds);
}

interface TeacherGroupRepository extends JpaRepository<TeacherGroup, Long> {
    boolean existsByTeacherId(Long teacherId);
    boolean existsByTeacherIdAndGroupId(Long teacherId, Long groupId);
    List<TeacherGroup> findByTeacherId(Long teacherId);
    void deleteByTeacherId(Long teacherId);
}

interface LessonRepository extends JpaRepository<DailyLesson, Long> {
    Optional<DailyLesson> findByStudentIdAndDate(Long studentId, LocalDate date);
    List<DailyLesson> findByStudentIdOrderByDateDesc(Long studentId);
    List<DailyLesson> findByDate(LocalDate date);
    List<DailyLesson> findByDateBetween(LocalDate start, LocalDate end);
    List<DailyLesson> findByStudentIdAndDateBetween(Long studentId, LocalDate start, LocalDate end);
    void deleteByStudentId(Long studentId);
}

interface ProgressRepository extends JpaRepository<QuranProgress, Long> {
    List<QuranProgress> findByStudentIdOrderByDateDescIdDesc(Long studentId);
    long countByStudentId(Long studentId);
    void deleteByStudentId(Long studentId);
    Optional<QuranProgress> findFirstByStudentIdAndDateAndTypeOrderByIdDesc(Long studentId, LocalDate date, ProgressType type);
    List<QuranProgress> findByDateOrderByStudentIdAscIdAsc(LocalDate date);
    List<QuranProgress> findByDateBetweenOrderByStudentIdAscDateAscIdAsc(LocalDate start, LocalDate end);
}

interface NoteRepository extends JpaRepository<TeacherNote, Long> {
    List<TeacherNote> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    void deleteByStudentId(Long studentId);
}

interface TaskRepository extends JpaRepository<StudentTask, Long> {
    List<StudentTask> findByStudentIdOrderByDueDateDescIdDesc(Long studentId);
    List<StudentTask> findByStudentIdAndCompletedFalseAndDueDateBeforeOrderByDueDateAsc(Long studentId, LocalDate date);
    void deleteByStudentId(Long studentId);
}

interface StudyPlanRepository extends JpaRepository<StudyPlan, Long> {
    List<StudyPlan> findByStudentIdAndStatusOrderByCreatedAtDesc(Long studentId, StudyPlanStatus status);
}

interface StudyPlanItemRepository extends JpaRepository<StudyPlanItem, Long> {
    List<StudyPlanItem> findByPlanIdOrderByDueDateAscIdAsc(Long planId);
    void deleteByPlanId(Long planId);
}

interface AiActionAuditRepository extends JpaRepository<AiActionAudit, Long> { }

interface AuditRepository extends JpaRepository<AuditLog, Long> {
    @Modifying
    @Query("update AuditLog a set a.actorId = null where a.actorId = :userId")
    void clearActor(@Param("userId") Long userId);
}
