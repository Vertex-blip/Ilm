package kz.medrese.backend.mvp;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StatsService {
    private final AuthService auth;
    private final StudentService students;
    private final LessonRepository lessons;
    private final ProgressRepository progress;

    StatsService(AuthService auth, StudentService students, LessonRepository lessons, ProgressRepository progress) {
        this.auth = auth;
        this.students = students;
        this.lessons = lessons;
        this.progress = progress;
    }

    @Transactional(readOnly = true)
    ApiDtos.Summary staffSummary() {
        StudentService.requireStaff(auth.current());
        List<ApiDtos.StudentView> visible = students.list();
        Set<Long> ids = visible.stream().map(ApiDtos.StudentView::id).collect(Collectors.toSet());
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDate first = weekStart.isBefore(monthStart) ? weekStart : monthStart;
        List<DailyLesson> recent = lessons.findByDateBetween(first, today).stream()
                .filter(lesson -> ids.contains(lesson.studentId)).toList();
        Map<String, Long> byGroup = Map.of(
                "GROUP_1", visible.stream().filter(v -> "GROUP_1".equals(v.groupCode())).count(),
                "GROUP_2", visible.stream().filter(v -> "GROUP_2".equals(v.groupCode())).count());
        return new ApiDtos.Summary(visible.size(), byGroup,
                counts(recent, today, today), counts(recent, weekStart, today),
                counts(recent, monthStart, today));
    }

    @Transactional(readOnly = true)
    ApiDtos.OwnSummary ownSummary() {
        User actor = auth.current();
        if (actor.role != Role.STUDENT || actor.status != AccountStatus.ACTIVE) throw ApiFailure.forbidden();
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDate first = weekStart.isBefore(monthStart) ? weekStart : monthStart;
        List<DailyLesson> recent = lessons.findByStudentIdAndDateBetween(actor.id, first, today);
        return new ApiDtos.OwnSummary(progress.countByStudentId(actor.id),
                counts(recent, weekStart, today), counts(recent, monthStart, today));
    }

    private static Map<LessonStatus, Long> counts(List<DailyLesson> lessons, LocalDate from, LocalDate to) {
        EnumMap<LessonStatus, Long> result = new EnumMap<>(LessonStatus.class);
        for (LessonStatus status : LessonStatus.values()) result.put(status, 0L);
        for (DailyLesson lesson : lessons) {
            if (!lesson.date.isBefore(from) && !lesson.date.isAfter(to)) {
                result.merge(lesson.status, 1L, Long::sum);
            }
        }
        return result;
    }
}
