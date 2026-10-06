package kz.medrese.backend.mvp;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class LearningService {
    static final ZoneId SCHOOL_ZONE = ZoneId.of("Asia/Qyzylorda");

    private final AuthService auth;
    private final StudentService students;
    private final UserRepository users;
    private final LessonRepository lessons;
    private final ProgressRepository progress;
    private final NoteRepository notes;
    private final TaskRepository tasks;
    private final TeacherGroupRepository teacherGroups;
    private final ProfileRepository profiles;
    private final AuditService audit;

    LearningService(AuthService auth, StudentService students, UserRepository users,
                    LessonRepository lessons, ProgressRepository progress, NoteRepository notes,
                    TaskRepository tasks, TeacherGroupRepository teacherGroups,
                    ProfileRepository profiles, AuditService audit) {
        this.auth = auth;
        this.students = students;
        this.users = users;
        this.lessons = lessons;
        this.progress = progress;
        this.notes = notes;
        this.tasks = tasks;
        this.teacherGroups = teacherGroups;
        this.profiles = profiles;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    List<ApiDtos.LessonView> ownLessons() {
        User student = ownStudent();
        return lessons.findByStudentIdOrderByDateDesc(student.id).stream().map(LearningService::lessonView).toList();
    }

    @Transactional(readOnly = true)
    List<ApiDtos.LessonView> studentLessons(Long studentId) {
        students.authorize(studentId);
        return lessons.findByStudentIdOrderByDateDesc(studentId).stream().map(LearningService::lessonView).toList();
    }

    @Transactional(readOnly = true)
    List<ApiDtos.LessonView> lessonsByDate(LocalDate date) {
        User actor = auth.current();
        StudentService.requireStaff(actor);
        if (date == null) {
            date = LocalDate.now(SCHOOL_ZONE);
        }
        if (date.isAfter(LocalDate.now(SCHOOL_ZONE))) {
            return List.of();
        }
        List<DailyLesson> found = lessons.findByDate(date);
        if (actor.role == Role.ADMIN) {
            return found.stream().map(LearningService::lessonView).toList();
        }
        Set<Long> accessibleStudentIds = getAccessibleStudentIds(actor.id);
        return found.stream()
                .filter(l -> accessibleStudentIds.contains(l.studentId))
                .map(LearningService::lessonView)
                .toList();
    }

    @Transactional
    ApiDtos.LessonView putLesson(Long studentId, LocalDate date, ApiDtos.LessonInput input) {
        User actor = auth.current();
        requireActiveStudent(studentId);
        validateDate(date);
        DailyLesson lesson = lessons.findByStudentIdAndDate(studentId, date).orElse(null);
        String action;
        if (lesson == null) {
            lesson = new DailyLesson();
            lesson.studentId = studentId;
            lesson.date = date;
            action = "LESSON_CREATED";
        } else {
            action = "LESSON_UPDATED";
        }
        lesson.status = input.status();
        lesson.teacherNote = input.teacherNote();
        lesson.recordedBy = actor.id;
        lessons.save(lesson);
        audit.record(actor.id, action, "DAILY_LESSON", lesson.id);
        return lessonView(lesson);
    }

    @Transactional(readOnly = true)
    List<ApiDtos.ProgressView> ownProgress() {
        User student = ownStudent();
        return progress.findByStudentIdOrderByDateDescIdDesc(student.id).stream()
                .map(LearningService::progressView).toList();
    }

    @Transactional(readOnly = true)
    List<ApiDtos.ProgressView> studentProgress(Long studentId) {
        students.authorize(studentId);
        return progress.findByStudentIdOrderByDateDescIdDesc(studentId).stream()
                .map(LearningService::progressView).toList();
    }

    @Transactional(readOnly = true)
    List<ApiDtos.ProgressView> journal(LocalDate date) {
        User actor = auth.current();
        StudentService.requireStaff(actor);
        if (date == null) {
            date = LocalDate.now(SCHOOL_ZONE);
        }
        if (date.isAfter(LocalDate.now(SCHOOL_ZONE))) {
            return List.of();
        }
        List<QuranProgress> found = progress.findByDateOrderByStudentIdAscIdAsc(date);
        if (actor.role == Role.ADMIN) {
            return found.stream().map(LearningService::progressView).toList();
        }
        Set<Long> accessibleStudentIds = getAccessibleStudentIds(actor.id);
        return found.stream()
                .filter(p -> accessibleStudentIds.contains(p.studentId))
                .map(LearningService::progressView)
                .toList();
    }

    @Transactional(readOnly = true)
    List<ApiDtos.ProgressView> journalRange(LocalDate start, LocalDate end) {
        User actor = auth.current();
        StudentService.requireStaff(actor);
        if (start == null || end == null || start.isAfter(end)) {
            throw ApiFailure.invalid("Invalid date range");
        }
        LocalDate today = LocalDate.now(SCHOOL_ZONE);
        if (start.isAfter(today)) {
            return List.of();
        }
        LocalDate effectiveEnd = end.isAfter(today) ? today : end;
        List<QuranProgress> found = progress.findByDateBetweenOrderByStudentIdAscDateAscIdAsc(start, effectiveEnd);
        if (actor.role == Role.ADMIN) {
            return found.stream().map(LearningService::progressView).toList();
        }
        Set<Long> accessibleStudentIds = getAccessibleStudentIds(actor.id);
        return found.stream()
                .filter(p -> accessibleStudentIds.contains(p.studentId))
                .map(LearningService::progressView)
                .toList();
    }

    private Set<Long> getAccessibleStudentIds(Long teacherId) {
        Set<Long> groupIds = teacherGroups.findByTeacherId(teacherId).stream()
                .map(tg -> tg.groupId)
                .collect(Collectors.toSet());
        if (groupIds.isEmpty()) {
            return Set.of();
        }
        return profiles.findAll().stream()
                .filter(p -> p.groupId != null && groupIds.contains(p.groupId))
                .map(p -> p.userId)
                .collect(Collectors.toSet());
    }

    @Transactional
    ApiDtos.ProgressView createProgress(Long studentId, ApiDtos.ProgressInput input) {
        User actor = auth.current();
        requireActiveStudent(studentId);
        validateProgress(input);
        QuranProgress entry = progress.findFirstByStudentIdAndDateAndTypeOrderByIdDesc(
                studentId, input.date(), input.type()).orElseGet(() -> {
                    QuranProgress created = new QuranProgress();
                    created.studentId = studentId;
                    return created;
                });
        copyProgress(input, entry);
        entry.recordedBy = actor.id;
        progress.save(entry);
        audit.record(actor.id, "QURAN_PROGRESS_CREATED", "QURAN_PROGRESS", entry.id);
        return progressView(entry);
    }

    @Transactional
    ApiDtos.ProgressView updateProgress(Long studentId, Long progressId, ApiDtos.ProgressInput input) {
        User actor = auth.current();
        requireActiveStudent(studentId);
        validateProgress(input);
        QuranProgress entry = progress.findById(progressId).orElseThrow(ApiFailure::missing);
        if (!entry.studentId.equals(studentId)) throw ApiFailure.missing();
        copyProgress(input, entry);
        entry.recordedBy = actor.id;
        progress.save(entry);
        audit.record(actor.id, "QURAN_PROGRESS_UPDATED", "QURAN_PROGRESS", entry.id);
        return progressView(entry);
    }

    @Transactional
    void deleteProgress(Long studentId, Long progressId) {
        User actor = auth.current();
        requireActiveStudent(studentId);
        QuranProgress entry = progress.findById(progressId).orElseThrow(ApiFailure::missing);
        if (!entry.studentId.equals(studentId)) throw ApiFailure.missing();
        progress.delete(entry);
        audit.record(actor.id, "QURAN_PROGRESS_DELETED", "QURAN_PROGRESS", progressId);
    }

    @Transactional(readOnly = true)
    List<ApiDtos.NoteView> studentNotes(Long studentId) {
        students.authorize(studentId);
        return notes.findByStudentIdOrderByCreatedAtDesc(studentId).stream()
                .map(LearningService::noteView).toList();
    }

    @Transactional
    ApiDtos.NoteView createNote(Long studentId, ApiDtos.NoteInput input) {
        User actor = auth.current();
        students.authorize(studentId);
        TeacherNote note = new TeacherNote();
        note.studentId = studentId;
        note.authorId = actor.id;
        note.text = input.text().trim();
        notes.save(note);
        return noteView(note);
    }

    @Transactional(readOnly = true)
    List<ApiDtos.TaskView> ownTasks() {
        User student = ownStudent();
        return tasks.findByStudentIdOrderByDueDateDescIdDesc(student.id).stream()
                .map(LearningService::taskView).toList();
    }

    @Transactional(readOnly = true)
    List<ApiDtos.TaskView> studentTasks(Long studentId) {
        students.authorize(studentId);
        return tasks.findByStudentIdOrderByDueDateDescIdDesc(studentId).stream()
                .map(LearningService::taskView).toList();
    }

    @Transactional
    ApiDtos.TaskView createTask(Long studentId, ApiDtos.TaskInput input) {
        User actor = auth.current();
        requireActiveStudent(studentId);
        if (input.pageFrom() > input.pageTo()) throw ApiFailure.invalid("Invalid page range");
        StudentTask task = new StudentTask();
        task.studentId = studentId;
        task.type = input.type();
        task.pageFrom = input.pageFrom();
        task.pageTo = input.pageTo();
        task.dueDate = input.dueDate();
        task.note = input.note();
        task.assignedBy = actor.id;
        task.completed = false;
        tasks.save(task);
        audit.record(actor.id, "STUDENT_TASK_CREATED", "STUDENT_TASK", task.id);
        return taskView(task);
    }

    private User ownStudent() {
        User user = auth.current();
        if (user.role != Role.STUDENT || user.status != AccountStatus.ACTIVE) throw ApiFailure.forbidden();
        return user;
    }

    private void requireActiveStudent(Long studentId) {
        students.authorize(studentId);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        if (student.status != AccountStatus.ACTIVE) throw ApiFailure.conflict("Student is not active");
    }

    private static void validateDate(LocalDate date) {
        if (date == null || date.isAfter(LocalDate.now(SCHOOL_ZONE))) {
            throw ApiFailure.invalid("Date must not be in the future");
        }
    }

    private static void validateProgress(ApiDtos.ProgressInput input) {
        validateDate(input.date());
        if (input.ayahFrom() > input.ayahTo() || input.ayahTo() > 286) {
            throw ApiFailure.invalid("Invalid ayah range");
        }
        if ((input.pageFrom() == null) != (input.pageTo() == null) ||
                (input.pageFrom() != null && input.pageFrom() > input.pageTo())) {
            throw ApiFailure.invalid("Invalid page range");
        }
    }

    private static void copyProgress(ApiDtos.ProgressInput input, QuranProgress entry) {
        entry.date = input.date();
        entry.surah = input.surah();
        entry.ayahFrom = input.ayahFrom();
        entry.ayahTo = input.ayahTo();
        entry.pageFrom = input.pageFrom();
        entry.pageTo = input.pageTo();
        entry.juz = input.juz();
        entry.type = input.type();
        entry.quality = input.quality();
        entry.note = input.note();
    }

    private static ApiDtos.LessonView lessonView(DailyLesson lesson) {
        return new ApiDtos.LessonView(lesson.id, lesson.studentId, lesson.date, lesson.status,
                lesson.teacherNote, lesson.recordedBy, lesson.createdAt, lesson.updatedAt);
    }

    private static ApiDtos.ProgressView progressView(QuranProgress entry) {
        return new ApiDtos.ProgressView(entry.id, entry.studentId, entry.date, entry.surah,
                entry.ayahFrom, entry.ayahTo, entry.pageFrom, entry.pageTo, entry.juz,
                entry.type, entry.quality, entry.note,
                entry.recordedBy, entry.createdAt, entry.updatedAt, weeklyPageCount(entry));
    }

    private static double weeklyPageCount(QuranProgress entry) {
        // Saturday records the recitation of the week's lessons, not additional lessons.
        DayOfWeek day = entry.date.getDayOfWeek();
        if (day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY) return 0;

        String note = entry.note == null ? "" : entry.note.trim().toLowerCase(Locale.ROOT);
        if (note.equals("-") || note.equals("—") || note.equals("тапсырмады")
                || note.startsWith("қайт")) return 0;

        boolean hasPages = entry.pageFrom != null && entry.pageTo != null;
        if (note.contains("нашар")) {
            return hasPages ? Math.max(0.5, entry.pageTo - entry.pageFrom + 1) : 0;
        }
        if (!hasPages) return 1;
        return note.contains("0.5") || note.contains("жарты")
                ? 0.5 : entry.pageTo - entry.pageFrom + 1;
    }

    private static ApiDtos.NoteView noteView(TeacherNote note) {
        return new ApiDtos.NoteView(note.id, note.studentId, note.authorId, note.text, note.createdAt);
    }

    private static ApiDtos.TaskView taskView(StudentTask task) {
        return new ApiDtos.TaskView(task.id, task.studentId, task.type, task.pageFrom, task.pageTo,
                task.dueDate, task.note, task.completed, task.assignedBy,
                task.createdAt, task.updatedAt);
    }
}
