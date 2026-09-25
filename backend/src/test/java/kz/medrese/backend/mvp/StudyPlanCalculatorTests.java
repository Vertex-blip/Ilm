package kz.medrese.backend.mvp;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StudyPlanCalculatorTests {
    private final StudyPlanCalculator calculator = new StudyPlanCalculator();

    @Test void distributesEveryPageExactlyOnceAndSkipsFriday() {
        var result = calculator.calculate(1, 10, LocalDate.of(2026, 9, 21),
                LocalDate.of(2026, 9, 27), Set.of(DayOfWeek.FRIDAY));
        assertThat(result).hasSize(6);
        assertThat(result).noneMatch(x -> x.dueDate().getDayOfWeek() == DayOfWeek.FRIDAY);
        assertThat(result.get(0).pageFrom()).isEqualTo(1);
        assertThat(result.get(result.size() - 1).pageTo()).isEqualTo(10);
        assertThat(result).allSatisfy(x -> assertThat(x.pageTo()).isGreaterThanOrEqualTo(x.pageFrom()));
    }

    @Test void rejectsAPlanWithNoStudyDay() {
        assertThatThrownBy(() -> calculator.calculate(1, 2, LocalDate.of(2026, 9, 25),
                LocalDate.of(2026, 9, 25), Set.of(DayOfWeek.FRIDAY)))
                .isInstanceOf(ApiFailure.class).hasMessage("The plan has no available study days");
    }
}
