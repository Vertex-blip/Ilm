package kz.medrese.backend.mvp;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/students")
class StudentController {
    private final StudentService students;
    StudentController(StudentService students) { this.students = students; }

    @GetMapping("/me") ApiDtos.StudentView own() { return students.own(); }
    @GetMapping List<ApiDtos.StudentView> list() { return students.list(); }
    @PostMapping ApiDtos.StudentView create(@Valid @RequestBody ApiDtos.StudentCreate input) {
        return students.create(input);
    }
    @GetMapping("/{id}") ApiDtos.StudentView one(@PathVariable Long id) { return students.one(id); }
    @GetMapping("/{id}/photo") ResponseEntity<byte[]> photo(@PathVariable Long id) {
        return students.photo(id);
    }
    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ApiDtos.StudentView uploadPhoto(@PathVariable Long id, @RequestPart("file") MultipartFile file) {
        return students.uploadPhoto(id, file);
    }
    @PostMapping("/{id}/approve") ApiDtos.StudentView approve(@PathVariable Long id,
            @Valid @RequestBody ApiDtos.GroupChange input) { return students.approve(id, input); }
    @PutMapping("/{id}/group") ApiDtos.StudentView move(@PathVariable Long id,
            @Valid @RequestBody ApiDtos.GroupChange input) { return students.move(id, input); }
    @PutMapping("/{id}") ApiDtos.StudentView edit(@PathVariable Long id,
            @Valid @RequestBody ApiDtos.StudentEdit input) { return students.edit(id, input); }
    @DeleteMapping("/{id}") ResponseEntity<Void> delete(@PathVariable Long id) {
        students.delete(id);
        return ResponseEntity.noContent().build();
    }
}
