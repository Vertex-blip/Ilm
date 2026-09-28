package kz.medrese.backend.mvp;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:aihistorytest;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;INIT=CREATE SCHEMA IF NOT EXISTS medrese",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.flyway.enabled=false",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.jpa.defer-datasource-initialization=true",
        "spring.sql.init.mode=always"
})
class AiConversationIntegrationTests {
    @Autowired IlmAiService ai;
    @Autowired AiConversationRepository conversations;
    @Autowired AiMessageRepository messages;
    @Autowired AiPendingActionRepository pending;
    @Autowired UserRepository users;
    @Autowired ProfileRepository profiles;
    @Autowired GroupRepository groups;
    @Autowired TeacherGroupRepository teacherGroups;
    @Autowired StudyPlanRepository plans;
    @Autowired StudyPlanItemRepository planItems;
    @Autowired TaskRepository tasks;
    @Autowired AiActionAuditRepository aiAudit;
    @Autowired PasswordEncoder passwords;
    @MockBean AiProvider provider;

    User teacher;
    User student;

    @BeforeEach void setUp() {
        pending.deleteAll(); messages.deleteAll(); conversations.deleteAll(); aiAudit.deleteAll();
        planItems.deleteAll(); plans.deleteAll(); tasks.deleteAll(); teacherGroups.deleteAll();
        profiles.deleteAll(); users.deleteAll();
        teacher = create("teacher@history.test", Role.TEACHER, null);
        StudentGroup group = groups.findByCode("GROUP_1").orElseGet(() -> {
            StudentGroup created = new StudentGroup();
            created.code = "GROUP_1";
            return groups.save(created);
        });
        student = create("student@history.test", Role.STUDENT, group.id);
        TeacherGroup assignment = new TeacherGroup(); assignment.teacherId = teacher.id; assignment.groupId = group.id;
        teacherGroups.save(assignment);
        authenticate(teacher);
        when(provider.model()).thenReturn("openai/gpt-oss-120b");
        when(provider.isConfigured()).thenReturn(true);
    }

    @AfterEach void clearContext() { SecurityContextHolder.clearContext(); }

    @Test void conversationRetainsTheSelectedStudentAcrossTurnsAndOnlyItsOwnerCanOpenIt() {
        AiHistoryDtos.Conversation chat = ai.createConversation();
        when(provider.complete(anyList(), anyList()))
                .thenReturn(toolCall("get_student_context", "{\"studentId\":" + student.id + "}"))
                .thenReturn(Map.of("role", "assistant", "content", "Махамбеттің соңғы деректері бойынша…"))
                .thenReturn(Map.of("role", "assistant", "content", "Оған жеке жоспар дайындаймын."));

        ApiDtos.AiChatResponse first = ai.chat(new ApiDtos.AiChatRequest(
                "Махамбеттің соңғы прогресін көрсет", false, null, null, chat.id(), null));
        ApiDtos.AiChatResponse second = ai.chat(new ApiDtos.AiChatRequest(
                "оған соңғы 6 парасына жоспар құр", false, null, null, chat.id(), null));
        assertThat(first.conversationId()).isEqualTo(chat.id());
        assertThat(second.answer()).contains("жоспар");
        assertThat(conversations.findById(chat.id()).orElseThrow().studentId).isEqualTo(student.id);
        assertThat(ai.conversation(chat.id()).messages()).extracting(AiHistoryDtos.Message::role)
                .containsExactly("user", "assistant", "user", "assistant");
        verify(provider, times(3)).complete(anyList(), anyList());

        User otherTeacher = create("other@history.test", Role.TEACHER, null);
        authenticate(otherTeacher);
        assertThat(ai.listConversations()).isEmpty();
        assertThatThrownBy(() -> ai.conversation(chat.id())).isInstanceOf(ApiFailure.class)
                .satisfies(error -> assertThat(((ApiFailure) error).status().value()).isEqualTo(404));
    }

    @Test void writeAlwaysPreviewsThenConfirmationIsTransactionalAndIdempotent() {
        AiHistoryDtos.Conversation chat = ai.createConversation();
        String arguments = "{\"studentId\":" + student.id + ",\"type\":\"REVISION\","
                + "\"pageFrom\":484,\"pageTo\":603,\"startDate\":\"2026-09-28\","
                + "\"deadline\":\"2026-11-27\",\"restDays\":[\"SATURDAY\",\"SUNDAY\"],\"assignTasks\":false}";
        when(provider.complete(anyList(), anyList())).thenReturn(toolCall("create_study_plan", arguments));

        // previewOnly=false is deliberately untrusted: mutation still only returns a server preview.
        ApiDtos.AiChatResponse preview = ai.chat(new ApiDtos.AiChatRequest(
                "Оған соңғы 6 параға екі айға жоспар құр", false, null, null, chat.id(), null));
        assertThat(preview.readyToConfirm()).isTrue();
        assertThat(preview.pendingAction()).isNotNull();
        assertThat(plans.count()).isZero();
        assertThat(preview.answer()).contains("120", "2026-09-28", "2026-11-27");

        UUID confirmationId = preview.pendingAction().id();
        ApiDtos.AiChatResponse completed = ai.chat(new ApiDtos.AiChatRequest(
                "Иә, растаймын", false, null, null, chat.id(), confirmationId));
        assertThat(completed.answer()).contains("ILM");
        assertThat(plans.count()).isEqualTo(1);
        assertThat(planItems.findByPlanIdOrderByDueDateAscIdAsc(plans.findAll().get(0).id)).allSatisfy(item -> {
            assertThat(item.dueDate.getDayOfWeek()).isNotIn(java.time.DayOfWeek.SATURDAY, java.time.DayOfWeek.SUNDAY);
        });

        ApiDtos.AiChatResponse replay = ai.chat(new ApiDtos.AiChatRequest(
                "Иә, растаймын", false, null, null, chat.id(), confirmationId));
        assertThat(replay.replayed()).isTrue();
        assertThat(replay.answer()).isEqualTo(completed.answer());
        assertThat(plans.count()).isEqualTo(1);
    }

    @Test void requestedFiveTurnPlanKeepsRestDaysAndCreatesExactlyOneProfilePlan() {
        AiHistoryDtos.Conversation chat = ai.createConversation();
        String initial = "{\"studentId\":" + student.id + ",\"type\":\"REVISION\","
                + "\"lastJuz\":6,\"startDate\":\"2026-09-28\",\"durationMonths\":2,\"assignTasks\":false}";
        when(provider.complete(anyList(), anyList()))
                .thenReturn(toolCall("get_student_context", "{\"studentId\":" + student.id + "}"))
                .thenReturn(Map.of("role", "assistant", "content", "Махамбеттің соңғы прогресі көрсетілді."))
                .thenReturn(toolCall("create_study_plan", initial))
                .thenReturn(toolCall("create_study_plan", "{\"restDays\":[\"SATURDAY\",\"SUNDAY\"]}"));

        ai.chat(new ApiDtos.AiChatRequest("Махамбеттің соңғы прогресін көрсет", false,
                null, null, chat.id(), null));
        ApiDtos.AiChatResponse firstPreview = ai.chat(new ApiDtos.AiChatRequest(
                "Оған соңғы 6 парасына 2 айға жоспар құр", false, null, null, chat.id(), null));
        assertThat(firstPreview.readyToConfirm()).isTrue();
        ApiDtos.AiChatResponse adjusted = ai.chat(new ApiDtos.AiChatRequest(
                "Сенбі жексенбі демалыс", false, null, null, chat.id(), null));
        assertThat(adjusted.answer()).contains("сенбі", "жексенбі");
        assertThat(plans.count()).isZero();

        ApiDtos.AiChatResponse insertion = ai.chat(new ApiDtos.AiChatRequest(
                "Профиліне енгіз", false, null, null, chat.id(), null));
        assertThat(insertion.answer()).contains("Иә, растаймын");
        assertThat(insertion.pendingAction().id()).isEqualTo(adjusted.pendingAction().id());
        verify(provider, times(4)).complete(anyList(), anyList());

        ApiDtos.AiChatResponse saved = ai.chat(new ApiDtos.AiChatRequest(
                "Иә, растаймын", false, null, null, chat.id(), insertion.pendingAction().id()));
        assertThat(saved.answer()).contains("енгізілді");
        assertThat(plans.count()).isEqualTo(1);
        var plan = plans.findAll().get(0);
        assertThat(plan.studentId).isEqualTo(student.id);
        assertThat(planItems.findByPlanIdOrderByDueDateAscIdAsc(plan.id)).allSatisfy(item ->
                assertThat(item.dueDate.getDayOfWeek()).isNotIn(
                        java.time.DayOfWeek.SATURDAY, java.time.DayOfWeek.SUNDAY));
        assertThat(ai.chat(new ApiDtos.AiChatRequest("Иә, растаймын", false,
                null, null, chat.id(), insertion.pendingAction().id())).replayed()).isTrue();
        assertThat(plans.count()).isEqualTo(1);
    }

    private User create(String email, Role role, Long groupId) {
        User value = new User(); value.email = email; value.fullName = role == Role.STUDENT ? "Махамбет Қонайұлы" : email;
        value.passwordHash = passwords.encode("ValidPassword123"); value.role = role; value.status = AccountStatus.ACTIVE;
        users.save(value);
        if (role == Role.STUDENT) { StudentProfile profile = new StudentProfile(); profile.userId = value.id; profile.groupId = groupId; profiles.save(profile); }
        return value;
    }

    private static void authenticate(User user) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                user.email, "test", List.of(new SimpleGrantedAuthority("ROLE_" + user.role.name()))));
    }

    private static Map<String, Object> toolCall(String name, String arguments) {
        return Map.of("role", "assistant", "content", "", "tool_calls", List.of(Map.of("id", UUID.randomUUID().toString(),
                "type", "function", "function", Map.of("name", name, "arguments", arguments))));
    }
}
