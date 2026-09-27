package kz.medrese.backend.mvp;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
class AiContextService {
    private final UserRepository users;
    private final ProfileRepository profiles;
    private final GroupRepository groups;
    private final TeacherGroupRepository teacherGroups;
    private final LessonRepository lessons;
    private final ProgressRepository progress;

    AiContextService(UserRepository users, ProfileRepository profiles, GroupRepository groups,
                     TeacherGroupRepository teacherGroups, LessonRepository lessons,
                     ProgressRepository progress) {
        this.users = users;
        this.profiles = profiles;
        this.groups = groups;
        this.teacherGroups = teacherGroups;
        this.lessons = lessons;
        this.progress = progress;
    }

    public String buildContextPrompt(User teacher, Long targetStudentId, String targetGroupCode) {
        LocalDate today = LocalDate.now(LearningService.SCHOOL_ZONE);
        List<TeacherGroup> assigned = teacherGroups.findByTeacherId(teacher.id);
        Set<Long> assignedGroupIds = assigned.stream().map(a -> a.groupId).collect(Collectors.toSet());
        Map<Long, StudentGroup> groupMap = groups.findAll().stream()
                .filter(g -> assignedGroupIds.contains(g.id))
                .collect(Collectors.toMap(g -> g.id, g -> g));

        StringBuilder sb = new StringBuilder();
        sb.append("CURRENT SYSTEM CONTEXT (Ground Truth):\n");
        sb.append("- Current date: ").append(today).append(" (Timezone: Asia/Qyzylorda)\n");
        sb.append("- Authenticated Teacher: ").append(teacher.fullName).append(" (ID: ").append(teacher.id).append(")\n");

        if (groupMap.isEmpty()) {
            sb.append("- Assigned Groups: None currently assigned.\n");
            return sb.toString();
        }

        List<String> assignedCodes = groupMap.values().stream().map(g -> g.code).toList();
        sb.append("- Teacher's Assigned Groups: ").append(String.join(", ", assignedCodes)).append("\n");

        // Specific Student target
        if (targetStudentId != null) {
            StudentProfile profile = profiles.findByUserId(targetStudentId)
                    .orElseThrow(ApiFailure::missing);
            if (profile.groupId == null || !assignedGroupIds.contains(profile.groupId)) {
                throw ApiFailure.forbidden();
            }
            User student = users.findById(targetStudentId).orElseThrow(ApiFailure::missing);
            StudentGroup sg = groupMap.get(profile.groupId);
            sb.append("\nFOCUSED STUDENT CONTEXT:\n");
            sb.append("- Name: ").append(student.fullName).append(" (ID: ").append(student.id).append(")\n");
            sb.append("- Group: ").append(sg != null ? sg.code : "N/A").append("\n");
            sb.append("- Memorization: memorizedJuz=").append(profile.memorizedJuz)
                    .append(", reinforcedJuz=").append(profile.reinforcedJuz)
                    .append(", needsRevisionJuz=").append(profile.needsRevisionJuz).append("\n");
            return sb.toString();
        }

        // Specific Group target
        if (targetGroupCode != null && !targetGroupCode.isBlank()) {
            StudentGroup sg = groups.findByCode(targetGroupCode.trim())
                    .orElseThrow(ApiFailure::missing);
            if (!assignedGroupIds.contains(sg.id)) {
                throw ApiFailure.forbidden();
            }
            List<StudentProfile> groupProfiles = profiles.findByGroupId(sg.id);
            sb.append("\nFOCUSED GROUP CONTEXT (").append(sg.code).append("):\n");
            appendGroupStudentsSummary(sb, groupProfiles, today);
            return sb.toString();
        }

        // "Барлық қолжетімді дерек" (All accessible data for this teacher)
        sb.append("\nALL ACCESSIBLE DATA FOR CURRENT TEACHER:\n");
        for (StudentGroup g : groupMap.values()) {
            List<StudentProfile> groupProfiles = profiles.findByGroupId(g.id);
            sb.append("• Group ").append(g.code).append(" (").append(groupProfiles.size()).append(" students):\n");
            appendGroupStudentsSummary(sb, groupProfiles, today);
        }

        return sb.toString();
    }

    private void appendGroupStudentsSummary(StringBuilder sb, List<StudentProfile> profilesList, LocalDate today) {
        if (profilesList.isEmpty()) {
            sb.append("  (No active students in group)\n");
            return;
        }
        List<String> studentSummaries = new ArrayList<>();
        int submittedCount = 0;
        int unsubmittedCount = 0;

        for (StudentProfile sp : profilesList) {
            User u = users.findById(sp.userId).orElse(null);
            if (u == null || u.status != AccountStatus.ACTIVE) continue;

            boolean hasLessonCompleted = lessons.findByStudentIdAndDate(u.id, today)
                    .map(l -> l.status == LessonStatus.COMPLETED).orElse(false);
            boolean hasProgressToday = progress.findFirstByStudentIdAndDateAndTypeOrderByIdDesc(
                    u.id, today, ProgressType.NEW_MEMORIZATION).isPresent()
                    || progress.findFirstByStudentIdAndDateAndTypeOrderByIdDesc(
                    u.id, today, ProgressType.REVISION).isPresent();

            boolean submitted = hasLessonCompleted || hasProgressToday;
            if (submitted) submittedCount++;
            else unsubmittedCount++;

            studentSummaries.add(String.format("  - %s (ID: %d): memorized=%d juz, reinforced=%d, needsRevision=%d | Today: %s",
                    u.fullName, u.id, sp.memorizedJuz, sp.reinforcedJuz, sp.needsRevisionJuz,
                    submitted ? "SUBMITTED" : "NOT_SUBMITTED"));
        }

        sb.append("  Summary today: ").append(submittedCount).append(" submitted, ")
                .append(unsubmittedCount).append(" not submitted\n");
        for (String line : studentSummaries) {
            sb.append(line).append("\n");
        }
    }
}
