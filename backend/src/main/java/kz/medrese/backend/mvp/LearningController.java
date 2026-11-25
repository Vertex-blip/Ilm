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
    private final StudyPlanReadService studyPlans;
    LearningController(LearningService learning, StudyPlanReadService studyPlans) { this.learning = learning; this.studyPlans = studyPlans; }

    @GetMapping("/me/study-plans") List<StudyPlanReadService.Plan> ownStudyPlans() { return studyPlans.own(); }
    @GetMapping("/{id}/study-plans") List<StudyPlanReadService.Plan> studyPlans(@PathVariable Long id) { return studyPlans.staff(id); }

    @GetMapping("/me/lessons") List<ApiDtos.LessonView> ownLessons(@RequestParam(required = false) Integer limit) {
        return learning.ownLessons(limit);
    }
    @GetMapping("/{id}/lessons") List<ApiDtos.LessonView> lessons(@PathVariable Long id) {
        return learning.studentLessons(id);
    }
    @PutMapping("/{id}/lessons/{date}") ApiDtos.LessonView lesson(@PathVariable Long id,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody ApiDtos.LessonInput input) { return learning.putLesson(id, date, input); }
    @GetMapping("/lessons") List<ApiDtos.LessonView> lessonsByDate(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return learning.lessonsByDate(date != null ? date : LocalDate.now(LearningService.SCHOOL_ZONE));
    }

    @GetMapping("/me/quran-progress") List<ApiDtos.ProgressView> ownProgress() {
        return learning.ownProgress();
    }
    @GetMapping("/{id}/quran-progress") List<ApiDtos.ProgressView> progress(@PathVariable Long id) {
        return learning.studentProgress(id);
    }
    @GetMapping("/quran-journal") List<ApiDtos.ProgressView> journal(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        if (startDate != null && endDate != null) {
            return learning.journalRange(startDate, endDate);
        }
        return learning.journal(date != null ? date : LocalDate.now(LearningService.SCHOOL_ZONE));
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
    @DeleteMapping("/{id}/quran-progress/{progressId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteProgress(@PathVariable Long id, @PathVariable Long progressId) {
        learning.deleteProgress(id, progressId);
    }

    @GetMapping("/{id}/notes") List<ApiDtos.NoteView> notes(@PathVariable Long id) {
        return learning.studentNotes(id);
    }
    @PostMapping("/{id}/notes") ResponseEntity<ApiDtos.NoteView> createNote(@PathVariable Long id,
            @Valid @RequestBody ApiDtos.NoteInput input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(learning.createNote(id, input));
    }

    @GetMapping("/me/tasks") List<ApiDtos.TaskView> ownTasks(@RequestParam(required = false) Integer limit) {
        return learning.ownTasks(limit);
    }
    @GetMapping("/{id}/tasks") List<ApiDtos.TaskView> tasks(@PathVariable Long id) {
        return learning.studentTasks(id);
    }
    @PostMapping("/{id}/tasks") ResponseEntity<ApiDtos.TaskView> createTask(@PathVariable Long id,
            @Valid @RequestBody ApiDtos.TaskInput input) {
        return ResponseEntity.status(HttpStatus.CREATED).body(learning.createTask(id, input));
    }
}
