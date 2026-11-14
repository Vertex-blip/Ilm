package kz.medrese.backend.mvp;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.EnumMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StatsService {
    private final AuthService auth;
    private final ProfileRepository profiles;
    private final LessonRepository lessons;
    private final ProgressRepository progress;

    StatsService(AuthService auth, ProfileRepository profiles, LessonRepository lessons, ProgressRepository progress) {
        this.auth = auth;
        this.profiles = profiles;
        this.lessons = lessons;
        this.progress = progress;
    }

    @Transactional(readOnly = true)
    StatsDtos.StaffSummary staffSummary() {
        User actor = auth.current();
        StudentService.requireStaff(actor);
        List<StudentGroupCount> studentCounts = profiles.countVisibleStudentsByGroup(actor.id,
                actor.role == Role.ADMIN, Role.STUDENT, AccountStatus.ACTIVE);
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDate first = weekStart.isBefore(monthStart) ? weekStart : monthStart;
        long totalStudents = studentCounts.stream().mapToLong(StudentGroupCount::getStudentCount).sum();
        List<LessonStatusCount> recent = totalStudents == 0 ? List.of()
                : lessons.countVisibleLessonsByDateAndStatus(actor.id, actor.role == Role.ADMIN,
                        Role.STUDENT, AccountStatus.ACTIVE, first, today);
        Map<String, Long> byGroup = Map.of(
                "GROUP_1", countGroup(studentCounts, "GROUP_1"),
                "GROUP_2", countGroup(studentCounts, "GROUP_2"));
        return new StatsDtos.StaffSummary(totalStudents, byGroup,
                aggregateCounts(recent, today, today), aggregateCounts(recent, weekStart, today),
                aggregateCounts(recent, monthStart, today), aggregatePeriod(recent, weekStart, today),
                aggregatePeriod(recent, monthStart, today));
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

    static StatsDtos.Period period(List<DailyLesson> lessons, LocalDate from, LocalDate to) {
        Map<LessonStatus, Long> totals = counts(lessons, from, to);
        return period(totals, from, to, date -> counts(lessons, date, date));
    }

    private static StatsDtos.Period aggregatePeriod(List<LessonStatusCount> lessons, LocalDate from, LocalDate to) {
        return period(aggregateCounts(lessons, from, to), from, to,
                date -> aggregateCounts(lessons, date, date));
    }

    private static StatsDtos.Period period(Map<LessonStatus, Long> totals, LocalDate from, LocalDate to,
                                          Function<LocalDate, Map<LessonStatus, Long>> countsByDate) {
        long total = totals.values().stream().mapToLong(Long::longValue).sum();
        long attended = total - totals.get(LessonStatus.ABSENT);
        List<StatsDtos.Day> daily = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
            Map<LessonStatus, Long> day = countsByDate.apply(date);
            daily.add(new StatsDtos.Day(date, day.get(LessonStatus.COMPLETED), day.get(LessonStatus.PARTIAL),
                    day.get(LessonStatus.NOT_COMPLETED), day.get(LessonStatus.ABSENT),
                    day.values().stream().mapToLong(Long::longValue).sum()));
        }
        // A lesson mark is one student's result on one day, not a unique student.
        // Partial / not completed describe work quality; only ABSENT means not present.
        return new StatsDtos.Period(from, to, total, attended,
                total == 0 ? 0 : (int) Math.round(100.0 * attended / total),
                total == 0 ? 0 : (int) Math.round(100.0 * totals.get(LessonStatus.COMPLETED) / total), daily);
    }

    private static long countGroup(List<StudentGroupCount> counts, String group) {
        return counts.stream().filter(row -> group.equals(row.getGroupCode()))
                .mapToLong(StudentGroupCount::getStudentCount).sum();
    }

    private static Map<LessonStatus, Long> aggregateCounts(List<LessonStatusCount> lessons,
                                                          LocalDate from, LocalDate to) {
        EnumMap<LessonStatus, Long> result = emptyCounts();
        for (LessonStatusCount lesson : lessons) {
            if (!lesson.getDate().isBefore(from) && !lesson.getDate().isAfter(to)) {
                result.merge(lesson.getStatus(), lesson.getLessonCount(), Long::sum);
            }
        }
        return result;
    }

    private static Map<LessonStatus, Long> counts(List<DailyLesson> lessons, LocalDate from, LocalDate to) {
        EnumMap<LessonStatus, Long> result = emptyCounts();
        for (DailyLesson lesson : lessons) {
            if (!lesson.date.isBefore(from) && !lesson.date.isAfter(to)) {
                result.merge(lesson.status, 1L, Long::sum);
            }
        }
        return result;
    }

    private static EnumMap<LessonStatus, Long> emptyCounts() {
        EnumMap<LessonStatus, Long> result = new EnumMap<>(LessonStatus.class);
        for (LessonStatus status : LessonStatus.values()) result.put(status, 0L);
        return result;
    }
}
