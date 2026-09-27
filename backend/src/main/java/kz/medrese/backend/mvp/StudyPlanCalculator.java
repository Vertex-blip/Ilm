package kz.medrese.backend.mvp;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** All exact workload arithmetic lives here, never in the language model. */
final class StudyPlanCalculator {
    record Allocation(LocalDate dueDate, int pageFrom, int pageTo) { }

    List<Allocation> calculate(int pageFrom, int pageTo, LocalDate start, LocalDate deadline,
                               Set<DayOfWeek> restDays) {
        if (pageFrom < 1 || pageTo > 604 || pageFrom > pageTo || start == null || deadline == null
                || start.isAfter(deadline)) throw ApiFailure.invalid("Invalid plan range or dates");
        List<LocalDate> studyDays = studyDays(start, deadline, restDays);
        int pages = pageTo - pageFrom + 1;
        if (studyDays.isEmpty()) throw ApiFailure.invalid("The plan has no available study days");
        int usedDays = Math.min(pages, studyDays.size());
        int base = pages / usedDays;
        int extra = pages % usedDays;
        List<Allocation> result = new ArrayList<>(usedDays);
        int cursor = pageFrom;
        for (int i = 0; i < usedDays; i++) {
            int count = base + (i < extra ? 1 : 0);
            result.add(new Allocation(studyDays.get(i), cursor, cursor + count - 1));
            cursor += count;
        }
        return List.copyOf(result);
    }

    List<LocalDate> studyDays(LocalDate start, LocalDate deadline, Set<DayOfWeek> restDays) {
        if (start == null || deadline == null || start.isAfter(deadline)
                || java.time.temporal.ChronoUnit.DAYS.between(start, deadline) > 731) throw ApiFailure.invalid("Invalid plan range or dates");
        List<LocalDate> result = new ArrayList<>();
        for (LocalDate day = start; !day.isAfter(deadline); day = day.plusDays(1)) {
            if (restDays == null || !restDays.contains(day.getDayOfWeek())) result.add(day);
        }
        return List.copyOf(result);
    }
}
