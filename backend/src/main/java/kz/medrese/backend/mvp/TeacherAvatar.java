package kz.medrese.backend.mvp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "teacher_avatars", schema = "medrese")
class TeacherAvatar {
    @Id @Column(name = "teacher_id") Long teacherId;
    @Column(name = "image_data", nullable = false) byte[] imageData;
    @Column(name = "content_type", nullable = false, length = 32) String contentType;
    @Column(name = "updated_at", nullable = false) Instant updatedAt;
}
