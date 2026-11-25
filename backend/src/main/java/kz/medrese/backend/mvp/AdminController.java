package kz.medrese.backend.mvp;

import jakarta.validation.Valid;
import java.util.Map;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
class AdminController {
    private final AdminService admin;
    AdminController(AdminService admin) { this.admin = admin; }

    @GetMapping("/users") List<ApiDtos.UserView> users() { return admin.listUsers(); }
    @GetMapping("/users/{id}") ApiDtos.UserView user(@PathVariable Long id) { return admin.oneUser(id); }
    @GetMapping("/teachers/{id}/groups") Map<String, Set<String>> teacherGroups(@PathVariable Long id) {
        return Map.of("groupCodes", admin.teacherGroups(id));
    }
    @GetMapping("/teachers/{id}/recovery-contact")
    ApiDtos.RecoveryContact recoveryContact(@PathVariable Long id) { return admin.recoveryContact(id); }

    @PutMapping("/teachers/{id}/recovery-contact")
    ApiDtos.RecoveryContact setRecoveryContact(@PathVariable Long id, @Valid @RequestBody ApiDtos.RecoveryContact input) {
        return admin.setRecoveryContact(id, input);
    }

    @PostMapping("/teachers")
    ResponseEntity<ApiDtos.TeacherCredential> createTeacher(@Valid @RequestBody ApiDtos.TeacherCreate input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(admin.createTeacher(input));
    }

    @PostMapping("/teachers/{id}/temporary-password")
    ApiDtos.TeacherCredential issueTemporaryPassword(@PathVariable Long id) {
        return admin.issueTemporaryPassword(id);
    }

    @PutMapping("/teachers/{id}")
    ApiDtos.UserView editTeacher(@PathVariable Long id, @Valid @RequestBody ApiDtos.TeacherEdit input) {
        return admin.editTeacher(id, input);
    }

    @DeleteMapping("/teachers/{id}")
    ResponseEntity<Void> deleteTeacher(@PathVariable Long id) {
        admin.deleteTeacher(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/teachers/{id}/groups")
    Map<String, Set<String>> groups(@PathVariable Long id, @Valid @RequestBody ApiDtos.TeacherGroups input) {
        return Map.of("groupCodes", admin.assignTeacherGroups(id, input));
    }

    @PatchMapping("/users/{id}/status")
    ApiDtos.UserView status(@PathVariable Long id, @Valid @RequestBody ApiDtos.StatusChange input) {
        return admin.setStatus(id, input);
    }

    @PatchMapping("/users/{id}/role")
    ApiDtos.UserView role(@PathVariable Long id, @Valid @RequestBody ApiDtos.RoleChange input) {
        return admin.setRole(id, input);
    }
}
