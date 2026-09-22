package kz.medrese.backend.mvp;

import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/teacher")
class TeacherController {
    private final TeacherService teachers;

    TeacherController(TeacherService teachers) {
        this.teachers = teachers;
    }

    @GetMapping("/groups")
    Set<String> groups() {
        return teachers.assignedGroups();
    }
}
