package kz.medrese.backend.mvp;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface TeacherAvatarRepository extends JpaRepository<TeacherAvatar, Long> {
    @Query("select count(p) from StudentProfile p, User u where p.userId = u.id and u.role = :role and u.status = :status and p.groupId in :groupIds")
    long countStudents(@Param("groupIds") List<Long> groupIds, @Param("role") Role role,
                       @Param("status") AccountStatus status);
}
