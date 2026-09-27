package kz.medrese.backend.mvp;

import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class StudyPlanReadService {
    record Item(LocalDate dueDate, int pageFrom, int pageTo, boolean completed) { }
    record Plan(Long planId, ProgressType type, int pageFrom, int pageTo, LocalDate startDate,
                LocalDate deadline, StudyPlanStatus status, String restDays, List<Item> items) { }

    private final AuthService auth;
    private final StudentService students;
    private final StudyPlanRepository plans;
    private final StudyPlanItemRepository items;

    StudyPlanReadService(AuthService auth, StudentService students, StudyPlanRepository plans,
                         StudyPlanItemRepository items) {
        this.auth = auth; this.students = students; this.plans = plans; this.items = items;
    }

    @Transactional(readOnly = true)
    List<Plan> staff(Long studentId) {
        User actor = auth.current();
        if (actor.role == Role.ADMIN) students.authorize(studentId);
        else students.authorize(studentId);
        return read(studentId);
    }

    @Transactional(readOnly = true)
    List<Plan> own() {
        User actor = auth.current();
        if (actor.role != Role.STUDENT || actor.status != AccountStatus.ACTIVE) throw ApiFailure.forbidden();
        return read(actor.id);
    }

    private List<Plan> read(Long studentId) {
        return plans.findByStudentIdAndStatusOrderByCreatedAtDesc(studentId, StudyPlanStatus.ACTIVE).stream()
                .map(plan -> new Plan(plan.id, plan.type, plan.pageFrom, plan.pageTo, plan.startDate, plan.deadline,
                        plan.status, plan.restDays, items.findByPlanIdOrderByDueDateAscIdAsc(plan.id).stream()
                        .map(item -> new Item(item.dueDate, item.pageFrom, item.pageTo, item.completed)).toList()))
                .toList();
    }
}
