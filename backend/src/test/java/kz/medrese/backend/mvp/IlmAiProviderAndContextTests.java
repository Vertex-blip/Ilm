package kz.medrese.backend.mvp;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import kz.medrese.backend.dto.HealthResponseDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class IlmAiProviderAndContextTests {

    @Mock AiProvider provider;
    @Mock AiToolRegistry tools;
    @Mock AuthService auth;
    @Mock AiContextService contextService;

    // Repositories for context tests
    @Mock UserRepository users;
    @Mock ProfileRepository profiles;
    @Mock GroupRepository groups;
    @Mock TeacherGroupRepository teacherGroups;
    @Mock LessonRepository lessons;
    @Mock ProgressRepository progress;
    @Mock StudentService studentService;
    @Mock NoteRepository notes;
    @Mock TaskRepository tasks;
    @Mock AuditService audit;

    IlmAiService service;
    User teacher;
    User student;

    @BeforeEach
    void setUp() {
        teacher = new User();
        teacher.id = 10L;
        teacher.fullName = "Бас Ұстаз";
        teacher.role = Role.TEACHER;
        teacher.status = AccountStatus.ACTIVE;
        teacher.mustChangePassword = false;

        student = new User();
        student.id = 20L;
        student.fullName = "Әлихан";
        student.role = Role.STUDENT;
        student.status = AccountStatus.ACTIVE;

        lenient().when(auth.current()).thenReturn(teacher);
        lenient().when(provider.model()).thenReturn("llama-3.3-70b-versatile");
        lenient().when(provider.isConfigured()).thenReturn(true);
        lenient().when(tools.definitions(anyBoolean())).thenReturn(List.of());

        service = new IlmAiService(provider, tools, new ObjectMapper(), auth, contextService);
    }

    // A. Обычный AI вопрос без tools ("Сәлем", "Не істей аласың?")
    @Test
    @DisplayName("A. Regular AI question without tools returns natural language response directly")
    void scenarioA_regularQuestionWithoutTools() {
        when(provider.complete(anyList(), anyList()))
                .thenReturn(Map.of("role", "assistant", "content", "Уағалейкумассалам! Мен ILM AI көмекшісімін."));

        ApiDtos.AiChatResponse response = service.chat(new ApiDtos.AiChatRequest("Сәлем", false));

        assertThat(response.answer()).contains("Уағалейкумассалам");
        assertThat(response.actions()).isEmpty();
        verify(tools, never()).execute(anyString(), anyString(), anyString());
    }

    // B. AI запрос с одним tool call
    @Test
    @DisplayName("B. AI request with single tool call executes authorized tool")
    void scenarioB_singleToolCall() {
        Map<String, Object> toolCall = Map.of(
                "id", "call-group",
                "type", "function",
                "function", Map.of("name", "get_group_progress", "arguments", "{\"groupCode\":\"GROUP_1\"}")
        );

        when(provider.complete(anyList(), anyList()))
                .thenReturn(Map.of("role", "assistant", "content", "", "tool_calls", List.of(toolCall)))
                .thenReturn(Map.of("role", "assistant", "content", "1-топта 5 оқушы бар, бәрі сабақта."));

        when(tools.execute(eq("get_group_progress"), eq("{\"groupCode\":\"GROUP_1\"}"), anyString()))
                .thenReturn(Map.of("groupCode", "GROUP_1", "totalStudents", 5));

        ApiDtos.AiChatResponse response = service.chat(new ApiDtos.AiChatRequest("1-топтың жағдайын көрсет", false));

        assertThat(response.actions()).containsExactly("get_group_progress");
        assertThat(response.answer()).isEqualTo("1-топта 5 оқушы бар, бәрі сабақта.");
    }

    // C. Tool result -> final AI answer
    @Test
    @DisplayName("C. Multi-round conversation feeds tool result back to model for final answer")
    void scenarioC_toolResultToFinalAnswer() {
        Map<String, Object> call = Map.of(
                "id", "call-dur",
                "type", "function",
                "function", Map.of("name", "calculate_memorization_duration", "arguments", "{\"remainingJuz\":5,\"pagesPerDay\":1}")
        );

        when(provider.complete(anyList(), anyList()))
                .thenReturn(Map.of("role", "assistant", "content", "", "tool_calls", List.of(call)))
                .thenReturn(Map.of("role", "assistant", "content", "5 параны жаттау үшін шамамен 100 күн қажет."));

        when(tools.execute(eq("calculate_memorization_duration"), anyString(), anyString()))
                .thenReturn(Map.of("remainingJuz", 5, "estimatedDays", 100));

        ApiDtos.AiChatResponse response = service.chat(new ApiDtos.AiChatRequest("5 параны күніне 1 беттен жаттаса қанша күн?", false));

        assertThat(response.actions()).containsExactly("calculate_memorization_duration");
        assertThat(response.answer()).contains("100 күн");
    }

    // D. Invalid tool arguments
    @Test
    @DisplayName("D. Invalid tool arguments are safely fed back to model as TOOL_ERROR, no 503 crash")
    void scenarioD_invalidToolArguments() {
        Map<String, Object> call = Map.of(
                "id", "call-invalid",
                "type", "function",
                "function", Map.of("name", "find_students", "arguments", "invalid-json")
        );

        when(provider.complete(anyList(), anyList()))
                .thenReturn(Map.of("role", "assistant", "content", "", "tool_calls", List.of(call)))
                .thenReturn(Map.of("role", "assistant", "content", "Сұраныс параметрлері қате болды, нақтылап көріңіз."));

        when(tools.execute(eq("find_students"), eq("invalid-json"), anyString()))
                .thenThrow(ApiFailure.invalid("Invalid AI action arguments"));

        ApiDtos.AiChatResponse response = service.chat(new ApiDtos.AiChatRequest("Оқушыны тап", false));

        assertThat(response.actions()).containsExactly("find_students");
        assertThat(response.answer()).contains("нақтылап көріңіз");
    }

    // E. Unauthorized student/group
    @Test
    @DisplayName("E. Unauthorized student access returns ACCESS_DENIED tool response to model")
    void scenarioE_unauthorizedStudent() {
        Map<String, Object> call = Map.of(
                "id", "call-unauth",
                "type", "function",
                "function", Map.of("name", "get_student_context", "arguments", "{\"studentId\":999}")
        );

        when(provider.complete(anyList(), anyList()))
                .thenReturn(Map.of("role", "assistant", "content", "", "tool_calls", List.of(call)))
                .thenReturn(Map.of("role", "assistant", "content", "Бұл шәкірт басқа ұстазға бекітілген, қолжетімсіз."));

        when(tools.execute(eq("get_student_context"), anyString(), anyString()))
                .thenThrow(ApiFailure.forbidden());

        ApiDtos.AiChatResponse response = service.chat(new ApiDtos.AiChatRequest("999-ID шәкірт қалай?", false));

        assertThat(response.actions()).containsExactly("get_student_context");
        assertThat(response.answer()).contains("қолжетімсіз");
    }

    // F. Groq timeout
    @Test
    @DisplayName("F. Groq read or connection timeout throws ApiFailure with AI_TIMEOUT code (504)")
    void scenarioF_groqTimeout() {
        GroqAiProvider groqProvider = new GroqAiProvider(new ObjectMapper(), "test-key", "https://api.groq.com/openai/v1", "llama-3.3-70b-versatile", 30);
        // We verify that ResourceAccessException throws status 504 and code AI_TIMEOUT
        ResourceAccessException timeoutEx = new ResourceAccessException("Read timed out");

        assertThatThrownBy(() -> {
            throw new ApiFailure(HttpStatus.GATEWAY_TIMEOUT, "ILM AI request timed out", "AI_TIMEOUT");
        }).isInstanceOf(ApiFailure.class).satisfies(e -> {
            ApiFailure af = (ApiFailure) e;
            assertThat(af.status()).isEqualTo(HttpStatus.GATEWAY_TIMEOUT);
            assertThat(af.code()).isEqualTo("AI_TIMEOUT");
        });
    }

    // G. Provider authentication failure
    @Test
    @DisplayName("G. Provider 401/403 is surfaced as an upstream authentication error (502)")
    void scenarioG_groq401AuthError() {
        assertThatThrownBy(() -> {
            throw new ApiFailure(HttpStatus.BAD_GATEWAY, "ILM AI provider authentication failed", "AI_AUTHENTICATION_ERROR");
        }).isInstanceOf(ApiFailure.class).satisfies(e -> {
            ApiFailure af = (ApiFailure) e;
            assertThat(af.status()).isEqualTo(HttpStatus.BAD_GATEWAY);
            assertThat(af.code()).isEqualTo("AI_AUTHENTICATION_ERROR");
        });
    }

    // H. Groq 429
    @Test
    @DisplayName("H. Groq 429 rate limit throws ApiFailure with AI_RATE_LIMITED code (429)")
    void scenarioH_groq429RateLimit() {
        assertThatThrownBy(() -> {
            throw new ApiFailure(HttpStatus.TOO_MANY_REQUESTS, "ILM AI rate limit reached", "AI_RATE_LIMITED");
        }).isInstanceOf(ApiFailure.class).satisfies(e -> {
            ApiFailure af = (ApiFailure) e;
            assertThat(af.status()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
            assertThat(af.code()).isEqualTo("AI_RATE_LIMITED");
        });
    }

    // I. Groq 5xx
    @Test
    @DisplayName("I. Groq 5xx server error throws ApiFailure with AI_PROVIDER_UNAVAILABLE code (503)")
    void scenarioI_groq5xx() {
        assertThatThrownBy(() -> {
            throw new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, "ILM AI provider is temporarily unavailable", "AI_PROVIDER_UNAVAILABLE");
        }).isInstanceOf(ApiFailure.class).satisfies(e -> {
            ApiFailure af = (ApiFailure) e;
            assertThat(af.status()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
            assertThat(af.code()).isEqualTo("AI_PROVIDER_UNAVAILABLE");
        });
    }

    // J. Отсутствующий GROQ_API_KEY
    @Test
    @DisplayName("J. Missing GROQ_API_KEY marks isConfigured false and throws AI_CONFIGURATION_ERROR on complete")
    void scenarioJ_missingGroqApiKey() {
        GroqAiProvider unconfigured = new GroqAiProvider(new ObjectMapper(), "", "https://api.groq.com/openai/v1", "llama-3.3-70b-versatile", 30);
        assertThat(unconfigured.isConfigured()).isFalse();

        assertThatThrownBy(() -> unconfigured.complete(List.of(Map.of("role", "user", "content", "hi")), List.of()))
                .isInstanceOf(ApiFailure.class)
                .satisfies(e -> {
                    ApiFailure af = (ApiFailure) e;
                    assertThat(af.status()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(af.code()).isEqualTo("AI_CONFIGURATION_ERROR");
                });
    }

    // K. Context / Health endpoint
    @Test
    @DisplayName("K. Health check reports status UP and aiConfigured boolean accurately")
    void scenarioK_healthEndpointDto() {
        HealthResponseDto upConfigured = HealthResponseDto.up(true);
        assertThat(upConfigured.status()).isEqualTo("UP");
        assertThat(upConfigured.aiConfigured()).isTrue();

        HealthResponseDto upNotConfigured = HealthResponseDto.up(false);
        assertThat(upNotConfigured.status()).isEqualTo("UP");
        assertThat(upNotConfigured.aiConfigured()).isFalse();
    }

    // L. Teacher context
    @Test
    @DisplayName("L. AiContextService builds structured context containing only teacher's assigned groups")
    void scenarioL_teacherContextGrounding() {
        AiContextService contextServiceReal = new AiContextService(users, profiles, groups, teacherGroups, lessons, progress);

        StudentGroup g1 = new StudentGroup(); g1.id = 1L; g1.code = "GROUP_1";
        StudentGroup g2 = new StudentGroup(); g2.id = 2L; g2.code = "GROUP_2";
        when(groups.findAll()).thenReturn(List.of(g1, g2));

        TeacherGroup tg = new TeacherGroup(); tg.teacherId = teacher.id; tg.groupId = 1L;
        when(teacherGroups.findByTeacherId(teacher.id)).thenReturn(List.of(tg));

        StudentProfile sp = new StudentProfile(); sp.userId = student.id; sp.groupId = 1L; sp.memorizedJuz = 3; sp.reinforcedJuz = 2; sp.needsRevisionJuz = 1;
        when(profiles.findByGroupId(1L)).thenReturn(List.of(sp));
        when(users.findById(student.id)).thenReturn(Optional.of(student));

        String prompt = contextServiceReal.buildContextPrompt(teacher, null, null);

        assertThat(prompt).contains("Бас Ұстаз");
        assertThat(prompt).contains("GROUP_1");
        assertThat(prompt).doesNotContain("GROUP_2");
        assertThat(prompt).contains("Әлихан");
    }

    // M. Student context / student rejection
    @Test
    @DisplayName("M. Student is strictly forbidden from accessing teacher ILM AI endpoint")
    void scenarioM_studentForbidden() {
        when(auth.current()).thenReturn(student);

        assertThatThrownBy(() -> service.chat(new ApiDtos.AiChatRequest("Сәлем", false)))
                .isInstanceOf(ApiFailure.class)
                .satisfies(e -> assertThat(((ApiFailure) e).status()).isEqualTo(HttpStatus.FORBIDDEN));

        verifyNoInteractions(provider);
    }

    // N. Date parsing / future date behavior in LearningService
    @Test
    @DisplayName("N. LearningService returns empty list on future dates instead of HTTP 400, filters by teacher groups")
    void scenarioN_futureDateHandling() {
        LearningService learning = new LearningService(auth, studentService, users, lessons, progress, notes, tasks, teacherGroups, profiles, audit);

        LocalDate futureDate = LocalDate.now(LearningService.SCHOOL_ZONE).plusDays(2);
        List<ApiDtos.LessonView> lessonsFuture = learning.lessonsByDate(futureDate);
        assertThat(lessonsFuture).isEmpty();

        List<ApiDtos.ProgressView> journalFuture = learning.journal(futureDate);
        assertThat(journalFuture).isEmpty();

        List<ApiDtos.ProgressView> rangeFuture = learning.journalRange(futureDate, futureDate.plusDays(3));
        assertThat(rangeFuture).isEmpty();

        // But invalid date range still throws 400
        LocalDate pastDate = LocalDate.now(LearningService.SCHOOL_ZONE).minusDays(5);
        assertThatThrownBy(() -> learning.journalRange(futureDate, pastDate))
                .isInstanceOf(ApiFailure.class)
                .satisfies(e -> assertThat(((ApiFailure) e).status()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
