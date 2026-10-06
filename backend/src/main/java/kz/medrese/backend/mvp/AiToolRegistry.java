package kz.medrese.backend.mvp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AiToolRegistry {
    private final ObjectMapper json;
    private final AuthService auth;
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final GroupRepository groups;
    private final TeacherGroupRepository teacherGroups;
    private final ProgressRepository progress;
    private final LessonRepository lessons;
    private final TaskRepository tasks;
    private final StudyPlanRepository plans;
    private final StudyPlanItemRepository planItems;
    private final AiActionAuditRepository aiAudit;
    private final StudyPlanCalculator calculator = new StudyPlanCalculator();

    AiToolRegistry(ObjectMapper json, AuthService auth, UserRepository users, ProfileRepository profiles,
                   GroupRepository groups, TeacherGroupRepository teacherGroups, ProgressRepository progress,
                   LessonRepository lessons, TaskRepository tasks, StudyPlanRepository plans,
                   StudyPlanItemRepository planItems, AiActionAuditRepository aiAudit) {
        this.json = json; this.auth = auth; this.users = users; this.profiles = profiles;
        this.groups = groups; this.teacherGroups = teacherGroups; this.progress = progress;
        this.lessons = lessons; this.tasks = tasks; this.plans = plans;
        this.planItems = planItems; this.aiAudit = aiAudit;
    }

    List<Map<String, Object>> definitions() {
        return List.of(
                tool("find_students", "Find accessible students by partial name and optional group code. Returns student list with memorization stats.", props(
                        "query", str("Optional partial student name; empty returns accessible students"),
                        "groupCode", str("Optional group code such as GROUP_1")), List.of()),
                tool("get_student_context", "Get an accessible student's profile, recent Quran progress, lessons, active plans and tasks.", props(
                        "studentId", integer("Student user id")), List.of("studentId")),
                tool("get_group_progress", "Get progress, attendance and lesson summary for an accessible group or all accessible groups and date range.", props(
                        "groupCode", str("Optional group code such as GROUP_1; if omitted checks all accessible groups"),
                        "startDate", date("Optional start date (YYYY-MM-DD), defaults to 7 days before endDate"),
                        "endDate", date("Optional end date (YYYY-MM-DD), defaults to today")),
                        List.of()),
                tool("get_missed_tasks", "Get overdue incomplete tasks for an accessible student or group.", props(
                        "studentId", integer("Optional student id"), "groupCode", str("Optional group code")), List.of()),
                tool("calculate_memorization_duration", "Calculate Quran memorization duration. Use this instead of doing arithmetic yourself. One juz (also called para/пара) is estimated as 20 pages.", props(
                        "remainingJuz", integer("Number of remaining juz/para, from 1 to 30"),
                        "pagesPerDay", integer("Memorization pace in pages per day")), List.of("remainingJuz", "pagesPerDay")),
                tool("create_study_plan", "Prepare a study plan for server preview. NEVER writes until the teacher confirms. Use durationMonths instead of calculating dates. For last N para use lastJuz; never infer goal from recorded memorizedJuz. Omitted parameters can come from the current draft.", props(
                        "studentId", integer("Student id"), "type", enumString("NEW_MEMORIZATION", "REVISION"),
                        "pageFrom", integer("First Quran page"), "pageTo", integer("Last Quran page"),
                        "startDate", date("First possible study date"), "deadline", date("Inclusive deadline"),
                        "restDays", arrayStrings("Days off, English day names"),
                        "durationMonths", integer("Calendar months from start; backend computes the inclusive deadline"),
                        "lastJuz", integer("Last N juz of the Quran, 1 to 30; backend selects exact Madani page boundaries"),
                        "assignTasks", bool("Create tasks for every calculated study day")),
                        List.of()),
                tool("reschedule_study_plan", "Recalculate all unfinished work in an active plan to a new inclusive deadline.", props(
                        "planId", integer("Plan id"), "startDate", date("New start date"),
                        "deadline", date("New inclusive deadline"), "restDays", arrayStrings("Days off, English day names"),
                        "assignTasks", bool("Create replacement tasks")), List.of("planId", "startDate", "deadline")),
                tool("assign_tasks", "Assign one or more explicit Quran page-range tasks to an accessible student.", props(
                        "studentId", integer("Student id"), "type", enumString("NEW_MEMORIZATION", "REVISION"),
                        "items", arrayObjects("Items with pageFrom, pageTo, dueDate and optional note")),
                        List.of("studentId", "type", "items"))
        );
    }

    List<Map<String, Object>> definitions(boolean readOnly) {
        if (!readOnly) return definitions();
        return definitions().stream().filter(tool -> {
            @SuppressWarnings("unchecked") Map<String, Object> function = (Map<String, Object>) tool.get("function");
            return !isMutation((String) function.get("name"));
        }).toList();
    }

    boolean isMutation(String name) {
        return Set.of("create_study_plan", "reschedule_study_plan", "assign_tasks").contains(name);
    }

    record Preview(String arguments, String summary) { }

    /** Validation and deterministic preview use the same input as the eventual transaction. */
    Preview preview(String name, String rawArguments, String language) {
        return preview(name, rawArguments, language, null);
    }

    Preview preview(String name, String rawArguments, String language, String draftArguments) {
        User actor = auth.current();
        if (actor.role != Role.TEACHER || actor.status != AccountStatus.ACTIVE || actor.mustChangePassword) throw ApiFailure.forbidden();
        JsonNode args;
        try { args = json.readTree(rawArguments); }
        catch (Exception ex) { throw ApiFailure.invalid("Invalid plan details"); }
        if (!(args instanceof com.fasterxml.jackson.databind.node.ObjectNode object)) throw ApiFailure.invalid("Invalid plan details");
        if (draftArguments != null && !draftArguments.isBlank()) {
            try {
                JsonNode draft = json.readTree(draftArguments);
                if (draft instanceof com.fasterxml.jackson.databind.node.ObjectNode previous) {
                    previous.fields().forEachRemaining(entry -> {
                        if (!object.has(entry.getKey())) object.set(entry.getKey(), entry.getValue());
                    });
                }
            } catch (Exception ex) {
                throw ApiFailure.invalid("Previous plan details could not be restored");
            }
        }
        boolean ru = "ru".equals(language);
        if ("create_study_plan".equals(name)) {
            long studentId = number(args, "studentId");
            authorize(actor, studentId);
            if (!args.hasNonNull("type")) object.put("type", "NEW_MEMORIZATION");
            if (!args.hasNonNull("startDate")) object.put("startDate", LocalDate.now(LearningService.SCHOOL_ZONE).toString());
            if (args.hasNonNull("durationMonths")) {
                int months = integer(args, "durationMonths");
                if (months < 1 || months > 24) throw ApiFailure.invalid("Plan duration must be 1 to 24 months");
                object.put("deadline", parseDate(args, "startDate").plusMonths(months).minusDays(1).toString());
            }
            if (args.hasNonNull("lastJuz")) {
                int last = integer(args, "lastJuz");
                if (last < 1 || last > 30) throw ApiFailure.invalid("Juz count must be 1 to 30");
                // Standard 604-page Madani mushaf: boundaries are data, never generated by the model.
                int[] starts = {1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582};
                object.put("pageFrom", starts[30 - last]); object.put("pageTo", 604);
            }
            parseType(args);
            int from = integer(args, "pageFrom"), to = integer(args, "pageTo");
            LocalDate start = parseDate(args, "startDate"), end = parseDate(args, "deadline");
            Set<DayOfWeek> rest = restDays(args);
            var schedule = calculator.calculate(from, to, start, end, rest);
            String student = users.findById(studentId).orElseThrow(ApiFailure::missing).fullName;
            String restText = rest.stream().sorted().map(day -> localizedDay(day, ru)).collect(java.util.stream.Collectors.joining(", "));
            int minimum = schedule.stream().mapToInt(a -> a.pageTo() - a.pageFrom() + 1).min().orElseThrow();
            int maximum = schedule.stream().mapToInt(a -> a.pageTo() - a.pageFrom() + 1).max().orElseThrow();
            String pace = minimum == maximum ? "" + minimum : minimum + "–" + maximum;
            String summary = ru
                    ? student + ": " + from + "–" + to + " стр. (" + (to-from+1) + " стр.), " + start + " — " + end + ". Учебных дней: " + calculator.studyDays(start, end, rest).size() + "; дней с заданием: " + schedule.size() + ", по " + pace + " стр."
                    : student + ": " + from + "–" + to + " бет (" + (to-from+1) + " бет), " + start + " — " + end + ". Оқу күндері: " + calculator.studyDays(start, end, rest).size() + "; тапсырма күндері: " + schedule.size() + ", күніне " + pace + " бет.";
            if (!rest.isEmpty()) summary += ru ? " Демалыс / Выходные: " + restText + "." : " Демалыс: " + restText + ".";
            summary += ru ? " План появится в профиле после подтверждения." : " Растағаннан кейін жоспар шәкірт профиліне енгізіледі.";
            return new Preview(object.toString(), summary);
        }
        if ("reschedule_study_plan".equals(name)) {
            StudyPlan plan = plans.findById(number(args, "planId")).orElseThrow(ApiFailure::missing);
            authorize(actor, plan.studentId);
            if (plan.status != StudyPlanStatus.ACTIVE) throw ApiFailure.conflict("Only an active plan can be rescheduled");
            calculator.calculate(plan.pageFrom, plan.pageTo, parseDate(args,"startDate"), parseDate(args,"deadline"), restDays(args));
            return new Preview(object.toString(), ru ? "Изменить сроки оставшихся заданий плана до " + args.path("deadline").asText() + ". Подтвердите изменение." : "Жоспардың қалған тапсырмаларын " + args.path("deadline").asText() + " күніне дейін қайта бөлу. Өзгерісті растаңыз.");
        }
        if ("assign_tasks".equals(name)) {
            long id = number(args,"studentId"); authorize(actor,id); parseType(args);
            JsonNode items = args.path("items");
            if (!items.isArray() || items.isEmpty() || items.size() > 100) throw ApiFailure.invalid("Invalid task items");
            List<String> details = new ArrayList<>();
            for (JsonNode item : items) {
                int from = integer(item,"pageFrom"), to = integer(item,"pageTo");
                if (from < 1 || to > 604 || from > to) throw ApiFailure.invalid("Invalid page range");
                LocalDate date = parseDate(item,"dueDate");
                details.add(from + "–" + to + " · " + date);
            }
            String student = users.findById(id).orElseThrow(ApiFailure::missing).fullName;
            return new Preview(object.toString(), student + ": " + String.join("; ", details) + (ru ? ". Создать задания после подтверждения." : ". Растағаннан кейін тапсырмалар беріледі."));
        }
        throw ApiFailure.invalid("Unknown action");
    }

    private static String localizedDay(DayOfWeek day, boolean ru) {
        return (ru ? new String[]{"понедельник","вторник","среда","четверг","пятница","суббота","воскресенье"}
                : new String[]{"дүйсенбі","сейсенбі","сәрсенбі","бейсенбі","жұма","сенбі","жексенбі"})[day.getValue()-1];
    }

    @Transactional
    Object execute(String name, String rawArguments, String requestId) {
        User actor = auth.current();
        if (actor.role != Role.TEACHER || actor.status != AccountStatus.ACTIVE || actor.mustChangePassword) {
            throw ApiFailure.forbidden();
        }
        JsonNode args;
        try { args = json.readTree(rawArguments == null ? "{}" : rawArguments); }
        catch (Exception exception) { throw ApiFailure.invalid("Invalid AI action arguments"); }
        Object result = switch (name) {
            case "find_students" -> findStudents(actor, text(args, "query", false), text(args, "groupCode", false));
            case "get_student_context" -> studentContext(actor, number(args, "studentId"));
            case "get_group_progress" -> groupProgress(actor, text(args, "groupCode", false),
                    optionalDate(args, "startDate"), optionalDate(args, "endDate"));
            case "get_missed_tasks" -> missedTasks(actor, optionalNumber(args, "studentId"), text(args, "groupCode", false));
            case "calculate_memorization_duration" -> memorizationDuration(integer(args, "remainingJuz"), integer(args, "pagesPerDay"));
            case "create_study_plan" -> createPlan(actor, args);
            case "reschedule_study_plan" -> reschedule(actor, args);
            case "assign_tasks" -> assignTasks(actor, args);
            default -> throw ApiFailure.invalid("Unknown AI action");
        };
        record(actor.id, requestId, name, "SUCCESS", summarize(result));
        return result;
    }

    private List<Map<String, Object>> findStudents(User actor, String query, String groupCode) {
        String needle = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);
        return accessibleProfiles(actor, groupCode).stream()
                .map(profile -> {
                    User user = users.findById(profile.userId).orElse(null);
                    return user != null ? Map.entry(profile, user) : null;
                })
                .filter(java.util.Objects::nonNull)
                .filter(entry -> entry.getValue().fullName.toLowerCase(Locale.ROOT).contains(needle))
                .limit(20)
                .map(entry -> {
                    StudentProfile profile = entry.getKey();
                    User user = entry.getValue();
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("studentId", user.id);
                    map.put("fullName", user.fullName);
                    map.put("groupCode", groupCode(profile.groupId));
                    map.put("memorizedJuz", profile.memorizedJuz);
                    map.put("reinforcedJuz", profile.reinforcedJuz);
                    map.put("needsRevisionJuz", profile.needsRevisionJuz);
                    return map;
                }).toList();
    }

    private Map<String, Object> studentContext(User actor, long studentId) {
        StudentProfile profile = authorize(actor, studentId);
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("studentId", student.id); out.put("fullName", student.fullName);
        out.put("groupCode", groupCode(profile.groupId)); out.put("memorizedJuz", profile.memorizedJuz);
        out.put("reinforcedJuz", profile.reinforcedJuz); out.put("needsRevisionJuz", profile.needsRevisionJuz);
        var recent = progress.findByStudentIdOrderByDateDescIdDesc(studentId).stream().limit(20).map(this::progressMap).toList();
        out.put("recentProgress", recent);
        out.put("hasRecordedMemorization", !recent.isEmpty() || profile.memorizedJuz > 0);
        out.put("dataNote", "memorizedJuz is a recorded DB fact, never the user's requested goal. Zero without progress records does not establish what the student has learned.");
        out.put("recentLessons", lessons.findByStudentIdOrderByDateDesc(studentId).stream().limit(14).map(this::lessonMap).toList());
        out.put("tasks", tasks.findByStudentIdOrderByDueDateDescIdDesc(studentId).stream().limit(30).map(this::taskMap).toList());
        out.put("activePlans", plans.findByStudentIdAndStatusOrderByCreatedAtDesc(studentId, StudyPlanStatus.ACTIVE).stream().map(this::planMap).toList());
        return out;
    }

    private Map<String, Object> groupProgress(User actor, String code, LocalDate start, LocalDate end) {
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        LocalDate s = start == null ? (end != null ? end.minusDays(7) : today.minusDays(7)) : start;
        LocalDate e = end == null ? today : end;
        if (s.isAfter(e)) {
            LocalDate tmp = s; s = e; e = tmp;
        }
        if (e.isAfter(today)) e = today;
        if (s.isAfter(today)) s = today;
        final LocalDate rangeStart = s;
        final LocalDate rangeEnd = e;

        List<StudentProfile> members = accessibleProfiles(actor, code);
        List<String> unsubmittedStudents = new ArrayList<>();
        int submittedTodayCount = 0;
        int unsubmittedTodayCount = 0;

        List<Map<String, Object>> rows = new ArrayList<>();
        for (StudentProfile p : members) {
            User user = users.findById(p.userId).orElse(null);
            if (user == null || user.status != AccountStatus.ACTIVE) continue;

            long entries = progress.findByStudentIdOrderByDateDescIdDesc(p.userId).stream()
                    .filter(x -> !x.date.isBefore(rangeStart) && !x.date.isAfter(rangeEnd)).count();
            long missed = lessons.findByStudentIdAndDateBetween(p.userId, rangeStart, rangeEnd).stream()
                    .filter(x -> x.status == LessonStatus.ABSENT || x.status == LessonStatus.NOT_COMPLETED).count();

            DailyLesson todayLesson = lessons.findByStudentIdAndDate(p.userId, today).orElse(null);
            LessonStatus todayStatus = todayLesson != null ? todayLesson.status : null;
            boolean progressToday = progress.findFirstByStudentIdAndDateAndTypeOrderByIdDesc(p.userId, today, ProgressType.NEW_MEMORIZATION).isPresent()
                    || progress.findFirstByStudentIdAndDateAndTypeOrderByIdDesc(p.userId, today, ProgressType.REVISION).isPresent();
            boolean submittedToday = (todayStatus == LessonStatus.COMPLETED) || progressToday;

            if (submittedToday) {
                submittedTodayCount++;
            } else {
                unsubmittedTodayCount++;
                unsubmittedStudents.add(user.fullName);
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", p.userId);
            row.put("fullName", user.fullName);
            row.put("groupCode", groupCode(p.groupId));
            row.put("memorizedJuz", p.memorizedJuz);
            row.put("reinforcedJuz", p.reinforcedJuz);
            row.put("needsRevisionJuz", p.needsRevisionJuz);
            row.put("progressEntries", entries);
            row.put("missedLessons", missed);
            row.put("todayStatus", todayStatus != null ? todayStatus.name() : "NOT_RECORDED");
            row.put("submittedToday", submittedToday);
            rows.add(row);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("groupCode", code != null && !code.isBlank() ? code : "ALL_ASSIGNED");
        out.put("startDate", rangeStart);
        out.put("endDate", rangeEnd);
        out.put("totalStudents", rows.size());
        out.put("submittedTodayCount", submittedTodayCount);
        out.put("unsubmittedTodayCount", unsubmittedTodayCount);
        out.put("unsubmittedStudents", unsubmittedStudents);
        out.put("students", rows);
        return out;
    }

    private List<Map<String, Object>> missedTasks(User actor, Long studentId, String code) {
        List<StudentProfile> candidates;
        if (studentId != null) candidates = List.of(authorize(actor, studentId));
        else if (code != null && !code.isBlank()) candidates = profiles.findByGroupId(authorizeGroup(actor, code).id);
        else candidates = accessibleProfiles(actor, null);
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        List<Map<String, Object>> result = new ArrayList<>();
        for (StudentProfile p : candidates) {
            User student = users.findById(p.userId).orElse(null);
            if (student == null) continue;
            for (StudentTask task : tasks.findByStudentIdAndCompletedFalseAndDueDateBeforeOrderByDueDateAsc(p.userId, today)) {
                Map<String, Object> row = new LinkedHashMap<>(taskMap(task));
                row.put("fullName", student.fullName); result.add(row);
            }
        }
        return result;
    }

    private Map<String, Object> memorizationDuration(int remainingJuz, int pagesPerDay) {
        if (remainingJuz < 1 || remainingJuz > 30 || pagesPerDay < 1 || pagesPerDay > 604) {
            throw ApiFailure.invalid("Invalid memorization workload");
        }
        int estimatedPages = remainingJuz * 20;
        int estimatedDays = (estimatedPages + pagesPerDay - 1) / pagesPerDay;
        return Map.of("remainingJuz", remainingJuz, "estimatedPages", estimatedPages,
                "pagesPerDay", pagesPerDay, "estimatedDays", estimatedDays,
                "note", "Estimate uses 20 pages per juz; exact page boundaries may vary.");
    }

    private Map<String, Object> createPlan(User actor, JsonNode args) {
        long studentId = number(args, "studentId"); authorize(actor, studentId);
        ProgressType type = parseType(args); int from = integer(args, "pageFrom"), to = integer(args, "pageTo");
        LocalDate start = parseDate(args, "startDate"), deadline = parseDate(args, "deadline");
        Set<DayOfWeek> rest = restDays(args); boolean assign = bool(args, "assignTasks", false);
        List<StudyPlanCalculator.Allocation> allocations = calculator.calculate(from, to, start, deadline, rest);
        StudyPlan plan = new StudyPlan(); plan.studentId = studentId; plan.type = type; plan.pageFrom = from; plan.pageTo = to;
        plan.startDate = start; plan.deadline = deadline; plan.restDays = rest.toString(); plan.status = StudyPlanStatus.ACTIVE;
        plan.createdBy = actor.id; plans.save(plan);
        saveAllocations(plan, allocations, assign, actor.id);
        return planResult(plan, allocations);
    }

    private Map<String, Object> reschedule(User actor, JsonNode args) {
        StudyPlan plan = plans.findById(number(args, "planId")).orElseThrow(ApiFailure::missing);
        authorize(actor, plan.studentId);
        if (plan.status != StudyPlanStatus.ACTIVE) throw ApiFailure.conflict("Only an active plan can be rescheduled");
        List<StudyPlanItem> old = planItems.findByPlanIdOrderByDueDateAscIdAsc(plan.id);
        List<StudyPlanItem> unfinished = old.stream().filter(item -> !item.completed &&
                (item.taskId == null || tasks.findById(item.taskId).map(t -> !t.completed).orElse(true))).toList();
        if (unfinished.isEmpty()) throw ApiFailure.conflict("The plan has no unfinished work");
        int from = unfinished.stream().mapToInt(x -> x.pageFrom).min().orElseThrow();
        int to = unfinished.stream().mapToInt(x -> x.pageTo).max().orElseThrow();
        LocalDate start = parseDate(args, "startDate"), deadline = parseDate(args, "deadline");
        Set<DayOfWeek> rest = restDays(args); boolean assign = bool(args, "assignTasks", false);
        List<StudyPlanCalculator.Allocation> allocations = calculator.calculate(from, to, start, deadline, rest);
        unfinished.stream().map(item -> item.taskId).filter(java.util.Objects::nonNull)
                .forEach(tasks::deleteById);
        planItems.deleteByPlanId(plan.id); plan.pageFrom = from; plan.pageTo = to; plan.startDate = start;
        plan.deadline = deadline; plan.restDays = rest.toString(); plans.save(plan);
        saveAllocations(plan, allocations, assign, actor.id);
        return planResult(plan, allocations);
    }

    private List<Map<String, Object>> assignTasks(User actor, JsonNode args) {
        long studentId = number(args, "studentId"); authorize(actor, studentId); ProgressType type = parseType(args);
        JsonNode items = args.path("items"); if (!items.isArray() || items.isEmpty() || items.size() > 100) throw ApiFailure.invalid("Invalid task items");
        List<Map<String, Object>> result = new ArrayList<>();
        for (JsonNode item : items) result.add(taskMap(newTask(studentId, type, integer(item, "pageFrom"),
                integer(item, "pageTo"), parseDate(item, "dueDate"), text(item, "note", false), actor.id)));
        return result;
    }

    private void saveAllocations(StudyPlan plan, List<StudyPlanCalculator.Allocation> allocations, boolean assign, long actorId) {
        for (var allocation : allocations) {
            StudyPlanItem item = new StudyPlanItem(); item.planId = plan.id; item.dueDate = allocation.dueDate();
            item.pageFrom = allocation.pageFrom(); item.pageTo = allocation.pageTo(); item.completed = false;
            if (assign) item.taskId = newTask(plan.studentId, plan.type, item.pageFrom, item.pageTo, item.dueDate,
                    "ILM AI plan #" + plan.id, actorId).id;
            planItems.save(item);
        }
    }

    private StudentTask newTask(long studentId, ProgressType type, int from, int to, LocalDate due, String note, long actorId) {
        if (from < 1 || to > 604 || from > to || due == null) throw ApiFailure.invalid("Invalid task range or date");
        StudentTask task = new StudentTask(); task.studentId = studentId; task.type = type; task.pageFrom = from;
        task.pageTo = to; task.dueDate = due; task.note = note; task.completed = false; task.assignedBy = actorId;
        return tasks.save(task);
    }

    private StudentProfile authorize(User actor, long studentId) {
        User student = users.findById(studentId).orElseThrow(ApiFailure::missing);
        if (student.role != Role.STUDENT || student.status != AccountStatus.ACTIVE) throw ApiFailure.missing();
        StudentProfile profile = profile(studentId);
        if (profile.groupId == null || !teacherGroups.existsByTeacherIdAndGroupId(actor.id, profile.groupId)) throw ApiFailure.forbidden();
        return profile;
    }
    private StudentGroup authorizeGroup(User actor, String code) {
        StudentGroup group = groups.findByCode(code).orElseThrow(ApiFailure::missing);
        if (!teacherGroups.existsByTeacherIdAndGroupId(actor.id, group.id)) throw ApiFailure.forbidden();
        return group;
    }
    private List<StudentProfile> accessibleProfiles(User actor, String code) {
        if (code != null && !code.isBlank()) return profiles.findByGroupId(authorizeGroup(actor, code).id);
        Set<Long> ids = teacherGroups.findByTeacherId(actor.id).stream().map(x -> x.groupId).collect(java.util.stream.Collectors.toSet());
        return profiles.findAll().stream().filter(p -> p.groupId != null && ids.contains(p.groupId)).toList();
    }
    private StudentProfile profile(long id) { return profiles.findByUserId(id).orElseThrow(ApiFailure::missing); }
    private String groupCode(Long id) { return id == null ? null : groups.findById(id).orElseThrow(ApiFailure::missing).code; }

    private Map<String, Object> planResult(StudyPlan p, List<StudyPlanCalculator.Allocation> a) { return Map.of(
            "plan", planMap(p), "availableStudyDays", a.size(), "pages", p.pageTo - p.pageFrom + 1,
            "schedule", a.stream().map(x -> Map.of("dueDate", x.dueDate(), "pageFrom", x.pageFrom(), "pageTo", x.pageTo())).toList()); }
    private Map<String, Object> planMap(StudyPlan p) { return Map.of("planId", p.id, "studentId", p.studentId, "type", p.type,
            "pageFrom", p.pageFrom, "pageTo", p.pageTo, "startDate", p.startDate, "deadline", p.deadline,
            "restDays", p.restDays, "status", p.status); }
    private Map<String, Object> progressMap(QuranProgress p) {
        ApiDtos.ProgressView view = LearningService.progressView(p);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("date", p.date); result.put("type", p.type); result.put("quality", p.quality);
        result.put("pageFrom", p.pageFrom); result.put("pageTo", p.pageTo); result.put("juz", p.juz);
        result.put("surah", p.surah); result.put("ayahFrom", p.ayahFrom); result.put("ayahTo", p.ayahTo);
        result.put("pages", view.pages()); result.put("pageCount", view.pageCount());
        result.put("wholeSurah", view.wholeSurah()); result.put("submittedPageCount", view.submittedPageCount());
        result.put("weeklyPageCount", view.weeklyPageCount());
        return result;
    }
    private Map<String, Object> lessonMap(DailyLesson l) { return Map.of("date", l.date, "status", l.status); }
    private Map<String, Object> taskMap(StudentTask t) { return Map.of("taskId",t.id,"studentId",t.studentId,"type",t.type,"pageFrom",t.pageFrom,"pageTo",t.pageTo,"dueDate",t.dueDate,"completed",t.completed); }
    private void record(long actor, String request, String tool, String status, String summary) {
        AiActionAudit a = new AiActionAudit();
            a.actorId = actor; a.requestId = request; a.toolName = tool;
            a.status = status; a.resultSummary = summary; aiAudit.save(a);
    }
    private String summarize(Object result) { return "Completed"; }

    private static ProgressType parseType(JsonNode n) { try{return ProgressType.valueOf(requiredText(n,"type"));}catch(Exception e){throw ApiFailure.invalid("Invalid plan type");} }
    private static LocalDate parseDate(JsonNode n,String k){try{return LocalDate.parse(requiredText(n,k));}catch(Exception e){throw ApiFailure.invalid("Invalid date");}}
    private static LocalDate optionalDate(JsonNode n, String k) {
        JsonNode v = n.get(k);
        if (v == null || v.isNull() || v.asText().isBlank()) return null;
        try { return LocalDate.parse(v.asText().trim()); }
        catch (Exception e) { throw ApiFailure.invalid("Invalid date: " + k); }
    }
    private static long number(JsonNode n,String k){JsonNode v=n.get(k);if(v==null||!v.canConvertToLong())throw ApiFailure.invalid(k+" is required");return v.longValue();}
    private static Long optionalNumber(JsonNode n,String k){JsonNode v=n.get(k);return v==null||v.isNull()?null:number(n,k);}
    private static int integer(JsonNode n,String k){long v=number(n,k);if(v<Integer.MIN_VALUE||v>Integer.MAX_VALUE)throw ApiFailure.invalid("Invalid number");return(int)v;}
    private static String requiredText(JsonNode n,String k){String v=text(n,k,true);return v;}
    private static String text(JsonNode n,String k,boolean required){JsonNode v=n.get(k);if(v==null||v.isNull()){if(required)throw ApiFailure.invalid(k+" is required");return null;}String s=v.asText().trim();if(required&&s.isEmpty())throw ApiFailure.invalid(k+" is required");return s;}
    private static boolean bool(JsonNode n,String k,boolean fallback){JsonNode v=n.get(k);return v==null?fallback:v.asBoolean(fallback);}
    private static Set<DayOfWeek> restDays(JsonNode n){Set<DayOfWeek>s=EnumSet.noneOf(DayOfWeek.class);JsonNode a=n.path("restDays");if(a.isMissingNode()||a.isNull())return s;if(!a.isArray())throw ApiFailure.invalid("restDays must be an array");for(JsonNode v:a){try{s.add(DayOfWeek.valueOf(v.asText().toUpperCase(Locale.ROOT)));}catch(Exception e){throw ApiFailure.invalid("Use English day names in restDays");}}return s;}

    private static Map<String,Object> tool(String name,String description,Map<String,Object> properties,List<String> required){
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("type", "object");
        params.put("properties", properties);
        if (required != null && !required.isEmpty()) {
            params.put("required", required);
        }
        return Map.of("type","function","function",Map.of("name",name,"description",description,"parameters",params));
    }
    private static Map<String,Object> props(Object... pairs){Map<String,Object>m=new LinkedHashMap<>();for(int i=0;i<pairs.length;i+=2)m.put((String)pairs[i],pairs[i+1]);return m;}
    private static Map<String,Object> str(String d){return Map.of("type","string","description",d);}
    private static Map<String,Object> integer(String d){return Map.of("type","integer","description",d);}
    private static Map<String,Object> date(String d){return Map.of("type","string","format","date","description",d);}
    private static Map<String,Object> bool(String d){return Map.of("type","boolean","description",d);}
    private static Map<String,Object> enumString(String... values){return Map.of("type","string","enum",values);}
    private static Map<String,Object> arrayStrings(String d){return Map.of("type","array","description",d,"items",Map.of("type","string","enum",DayOfWeek.values()));}
    private static Map<String,Object> arrayObjects(String d){return Map.of("type","array","description",d,"maxItems",100,"items",Map.of("type","object","properties",props("pageFrom",Map.of("type","integer"),"pageTo",Map.of("type","integer"),"dueDate",Map.of("type","string","format","date"),"note",Map.of("type","string")),"required",List.of("pageFrom","pageTo","dueDate")));}
}
