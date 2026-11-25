package kz.medrese.backend.mvp;

import java.time.LocalDate;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Pageable;

interface UserRepository extends JpaRepository<User, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> lockById(@Param("id") Long id);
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

    // A list needs only the presence of a photo, never the photo bytes or account password.
    @Query("""
            select u.id as id, u.email as email, u.fullName as fullName, u.status as status,
                   p.id as profileId, g.code as groupCode, p.memorizedJuz as memorizedJuz,
                   p.reinforcedJuz as reinforcedJuz, p.needsRevisionJuz as needsRevisionJuz,
                   p.targetYears as targetYears, (p.photoData is not null) as hasPhoto,
                   p.createdAt as createdAt, p.updatedAt as updatedAt
            from User u left join StudentProfile p on p.userId = u.id
                        left join StudentGroup g on g.id = p.groupId
            where u.role = :role and (:allGroups = true
                or p.groupId in (select t.groupId from TeacherGroup t where t.teacherId = :actorId)
                or (p.groupId is null and u.status = :pending
                    and exists (select t.id from TeacherGroup t where t.teacherId = :actorId)))
            order by u.id
            """)
    List<StudentListRow> visibleStudents(@Param("actorId") Long actorId, @Param("allGroups") boolean allGroups,
                                         @Param("role") Role role, @Param("pending") AccountStatus pending);

    @Query("""
            select u.id as id, u.email as email, u.fullName as fullName, u.status as status,
                   p.id as profileId, g.code as groupCode, p.memorizedJuz as memorizedJuz,
                   p.reinforcedJuz as reinforcedJuz, p.needsRevisionJuz as needsRevisionJuz,
                   p.targetYears as targetYears, (p.photoData is not null) as hasPhoto,
                   p.createdAt as createdAt, p.updatedAt as updatedAt
            from User u join StudentProfile p on p.userId = u.id
                        left join StudentGroup g on g.id = p.groupId
            where u.id = :userId
            """)
    Optional<StudentListRow> findStudentViewByUserId(@Param("userId") Long userId);

    @Query("""
            select g.code as groupCode, count(u.id) as studentCount
            from User u join StudentProfile p on p.userId = u.id
                        left join StudentGroup g on g.id = p.groupId
            where u.role = :role and u.status = :status and (:allGroups = true
                or p.groupId in (select t.groupId from TeacherGroup t where t.teacherId = :actorId))
            group by g.code
            """)
    List<StudentGroupCount> countVisibleStudentsByGroup(@Param("actorId") Long actorId,
            @Param("allGroups") boolean allGroups, @Param("role") Role role, @Param("status") AccountStatus status);
}

interface StudentGroupCount {
    String getGroupCode();
    long getStudentCount();
}

interface StudentListRow {
    Long getId();
    String getEmail();
    String getFullName();
    AccountStatus getStatus();
    Long getProfileId();
    String getGroupCode();
    int getMemorizedJuz();
    int getReinforcedJuz();
    int getNeedsRevisionJuz();
    Integer getTargetYears();
    boolean getHasPhoto();
    Instant getCreatedAt();
    Instant getUpdatedAt();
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
    List<DailyLesson> findByStudentIdOrderByDateDescIdDesc(Long studentId, Pageable pageable);
    List<DailyLesson> findByDate(LocalDate date);
    List<DailyLesson> findByDateBetween(LocalDate start, LocalDate end);
    List<DailyLesson> findByStudentIdAndDateBetween(Long studentId, LocalDate start, LocalDate end);
    List<DailyLesson> findByStudentIdInAndDateBetween(Set<Long> studentIds, LocalDate start, LocalDate end);
    @Query("""
            select l from DailyLesson l where l.date = :date and l.studentId in
                (select p.userId from StudentProfile p where p.groupId in
                    (select t.groupId from TeacherGroup t where t.teacherId = :teacherId))
            """)
    List<DailyLesson> findVisibleByDate(@Param("teacherId") Long teacherId, @Param("date") LocalDate date);
    @Query("""
            select l.date as date, l.status as status, count(l.id) as lessonCount
            from DailyLesson l join StudentProfile p on p.userId = l.studentId
                               join User u on u.id = l.studentId
            where l.date between :start and :end and u.role = :role and u.status = :status
                and (:allGroups = true or p.groupId in
                    (select t.groupId from TeacherGroup t where t.teacherId = :actorId))
            group by l.date, l.status
            """)
    List<LessonStatusCount> countVisibleLessonsByDateAndStatus(@Param("actorId") Long actorId,
            @Param("allGroups") boolean allGroups, @Param("role") Role role, @Param("status") AccountStatus status,
            @Param("start") LocalDate start, @Param("end") LocalDate end);
    void deleteByStudentId(Long studentId);
}

interface LessonStatusCount {
    LocalDate getDate();
    LessonStatus getStatus();
    long getLessonCount();
}

interface ProgressRepository extends JpaRepository<QuranProgress, Long> {
    List<QuranProgress> findByStudentIdOrderByDateDescIdDesc(Long studentId);
    long countByStudentId(Long studentId);
    void deleteByStudentId(Long studentId);
    Optional<QuranProgress> findFirstByStudentIdAndDateAndTypeOrderByIdDesc(Long studentId, LocalDate date, ProgressType type);
    List<QuranProgress> findByDateOrderByStudentIdAscIdAsc(LocalDate date);
    List<QuranProgress> findByDateBetweenOrderByStudentIdAscDateAscIdAsc(LocalDate start, LocalDate end);
    @Query("""
            select q from QuranProgress q where q.date = :date and q.studentId in
                (select p.userId from StudentProfile p where p.groupId in
                    (select t.groupId from TeacherGroup t where t.teacherId = :teacherId))
            order by q.studentId, q.id
            """)
    List<QuranProgress> findVisibleByDate(@Param("teacherId") Long teacherId, @Param("date") LocalDate date);
    @Query("""
            select q from QuranProgress q where q.date between :start and :end and q.studentId in
                (select p.userId from StudentProfile p where p.groupId in
                    (select t.groupId from TeacherGroup t where t.teacherId = :teacherId))
            order by q.studentId, q.date, q.id
            """)
    List<QuranProgress> findVisibleByDateBetween(@Param("teacherId") Long teacherId,
                                               @Param("start") LocalDate start, @Param("end") LocalDate end);
}

interface NoteRepository extends JpaRepository<TeacherNote, Long> {
    List<TeacherNote> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    void deleteByStudentId(Long studentId);
}

interface TaskRepository extends JpaRepository<StudentTask, Long> {
    List<StudentTask> findByStudentIdOrderByDueDateDescIdDesc(Long studentId);
    List<StudentTask> findByStudentIdOrderByDueDateDescIdDesc(Long studentId, Pageable pageable);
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
