package kz.medrese.backend.mvp;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class StatsServiceTests {
    private final LocalDate monday = LocalDate.of(2026, 9, 21);

    @Test void lessonRecordsCountStudentDaysAndAttendanceIsDistinctFromCompletion() {
        var period = StatsService.period(List.of(
                lesson(17L, monday, LessonStatus.COMPLETED),
                lesson(17L, monday.plusDays(1), LessonStatus.PARTIAL),
                lesson(17L, monday.plusDays(2), LessonStatus.NOT_COMPLETED),
                lesson(18L, monday, LessonStatus.ABSENT)), monday, monday.plusDays(6));
        assertThat(period.lessonRecords()).isEqualTo(4);
        assertThat(period.attendedRecords()).isEqualTo(3);
        assertThat(period.attendanceRate()).isEqualTo(75);
        assertThat(period.completionRate()).isEqualTo(25);
        assertThat(period.daily()).hasSize(7);
        assertThat(period.daily().get(0).total()).isEqualTo(2);
        assertThat(period.daily().get(6).total()).isZero();
    }

    @Test void periodBoundariesAreInclusiveAndEmptyDataDoesNotInventAttendance() {
        var period = StatsService.period(List.of(
                lesson(17L, monday.minusDays(1), LessonStatus.COMPLETED),
                lesson(17L, monday.plusDays(7), LessonStatus.COMPLETED)), monday, monday.plusDays(6));
        assertThat(period.lessonRecords()).isZero();
        assertThat(period.attendanceRate()).isZero();
        assertThat(period.daily()).allSatisfy(day -> assertThat(day.total()).isZero());
    }

    private DailyLesson lesson(Long studentId, LocalDate date, LessonStatus status) {
        DailyLesson lesson = new DailyLesson();
        lesson.studentId = studentId;
        lesson.date = date;
        lesson.status = status;
        return lesson;
    }
}
