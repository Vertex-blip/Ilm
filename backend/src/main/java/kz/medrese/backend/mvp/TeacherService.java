package kz.medrese.backend.mvp;

import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TeacherService {
    private final AuthService auth;
    private final TeacherGroupRepository assignments;
    private final GroupRepository groups;

    TeacherService(AuthService auth, TeacherGroupRepository assignments, GroupRepository groups) {
        this.auth = auth;
        this.assignments = assignments;
        this.groups = groups;
    }

    @Transactional(readOnly = true)
    Set<String> assignedGroups() {
        User teacher = auth.current();
        if (teacher.role != Role.TEACHER || teacher.status != AccountStatus.ACTIVE) throw ApiFailure.forbidden();
        return assignments.findByTeacherId(teacher.id).stream()
                .map(item -> groups.findById(item.groupId).orElseThrow(ApiFailure::missing).code)
                .collect(Collectors.toSet());
    }
}
