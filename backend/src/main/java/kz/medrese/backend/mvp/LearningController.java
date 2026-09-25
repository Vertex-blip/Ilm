package kz.medrese.backend.mvp;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/students")
class LearningController {
    private final LearningService learning;
    LearningController(LearningService learning) { this.learning = learning; }

    @GetMapping("/me/lessons") List<ApiDtos.LessonView> ownLessons() { return learning.ownLessons(); }
    @GetMapping("/{id}/lessons") List<ApiDtos.LessonView> lessons(@PathVariable Long id) {
        return learning.studentLessons(id);
    }
    @PutMapping("/{id}/lessons/{date}") ApiDtos.LessonView lesson(@PathVariable Long id,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody ApiDtos.LessonInput input) { return learning.putLesson(id, date, input); }

    @GetMapping("/me/quran-progress") List<ApiDtos.ProgressView> ownProgress() {
        return learning.ownProgress();
    }
    @GetMapping("/{id}/quran-progress") List<ApiDtos.ProgressView> progress(@PathVariable Long id) {
        return learning.studentProgress(id);
    }
    @GetMapping("/quran-journal") List<ApiDtos.ProgressView> journal(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return learning.journal(date);
    }
    @PostMapping("/{id}/quran-progress") ResponseEntity<ApiDtos.ProgressView> createProgress(
            @PathVariable Long id, @Valid @RequestBody ApiDtos.ProgressInput input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(learning.createProgress(id, input));
    }
    @PutMapping("/{id}/quran-progress/{progressId}") ApiDtos.ProgressView updateProgress(
            @PathVariable Long id, @PathVariable Long progressId,
            @Valid @RequestBody ApiDtos.ProgressInput input) {
        return learning.updateProgress(id, progressId, input);
    }

    @GetMapping("/{id}/notes") List<ApiDtos.NoteView> notes(@PathVariable Long id) {
        return learning.studentNotes(id);
    }
    @PostMapping("/{id}/notes") ResponseEntity<ApiDtos.NoteView> createNote(@PathVariable Long id,
            @Valid @RequestBody ApiDtos.NoteInput input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(learning.createNote(id, input));
    }

    @GetMapping("/me/tasks") List<ApiDtos.TaskView> ownTasks() { return learning.ownTasks(); }
    @GetMapping("/{id}/tasks") List<ApiDtos.TaskView> tasks(@PathVariable Long id) {
        return learning.studentTasks(id);
    }
    @PostMapping("/{id}/tasks") ResponseEntity<ApiDtos.TaskView> createTask(@PathVariable Long id,
            @Valid @RequestBody ApiDtos.TaskInput input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(learning.createTask(id, input));
    }
}
