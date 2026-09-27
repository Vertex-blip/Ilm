package kz.medrese.backend.mvp;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
class IlmAiController {
    private final IlmAiService ai;
    IlmAiController(IlmAiService ai) { this.ai = ai; }

    @PostMapping("/chat")
    ApiDtos.AiChatResponse chat(@Valid @RequestBody ApiDtos.AiChatRequest input) { return ai.chat(input); }

    @PostMapping("/conversations")
    AiHistoryDtos.Conversation create() { return ai.createConversation(); }

    @org.springframework.web.bind.annotation.GetMapping("/conversations")
    List<AiHistoryDtos.Conversation> list() { return ai.listConversations(); }

    @org.springframework.web.bind.annotation.GetMapping("/conversations/{id}")
    AiHistoryDtos.Detail get(@org.springframework.web.bind.annotation.PathVariable UUID id) { return ai.conversation(id); }

    @PostMapping("/conversations/{id}/cancel")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void cancel(@org.springframework.web.bind.annotation.PathVariable UUID id) { ai.cancelPending(id); }
}
