package kz.medrese.backend.mvp;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

final class StatsDtos {
    private StatsDtos() { }
    record Day(LocalDate date, long completed, long partial, long notCompleted, long absent, long total) { }
    record Period(LocalDate fromDate, LocalDate toDate, long lessonRecords, long attendedRecords,
                  int attendanceRate, int completionRate, List<Day> daily) { }
    record StaffSummary(long totalStudents, Map<String, Long> studentsPerGroup,
                        Map<LessonStatus, Long> today, Map<LessonStatus, Long> week,
                        Map<LessonStatus, Long> month, Period weekMetrics, Period monthMetrics) { }
}
