package kz.medrese.backend.mvp;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

interface UserRepository extends JpaRepository<User, Long> {
    List<User> findAllByOrderByIdAsc();
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    long countByRole(Role role);
    long countByRoleAndStatus(Role role, AccountStatus status);
    List<User> findByRoleOrderByIdAsc(Role role);
}

interface GroupRepository extends JpaRepository<StudentGroup, Long> {
    Optional<StudentGroup> findByCode(String code);
}

interface ProfileRepository extends JpaRepository<StudentProfile, Long> {
    Optional<StudentProfile> findByUserId(Long userId);
    List<StudentProfile> findByGroupId(Long groupId);
    long countByGroupId(Long groupId);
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
    List<DailyLesson> findByDateBetween(LocalDate start, LocalDate end);
    List<DailyLesson> findByStudentIdAndDateBetween(Long studentId, LocalDate start, LocalDate end);
}

interface ProgressRepository extends JpaRepository<QuranProgress, Long> {
    List<QuranProgress> findByStudentIdOrderByDateDescIdDesc(Long studentId);
    long countByStudentId(Long studentId);
}

interface NoteRepository extends JpaRepository<TeacherNote, Long> {
    List<TeacherNote> findByStudentIdOrderByCreatedAtDesc(Long studentId);
}

interface AuditRepository extends JpaRepository<AuditLog, Long> { }
