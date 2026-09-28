package kz.medrese.backend.mvp;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
class IlmAiController {
    private final IlmAiService ai;
    // Keep one connection available for sign-in and regular reads while a model call is running.
    private final Semaphore chatSlot = new Semaphore(1, true);
    IlmAiController(IlmAiService ai) { this.ai = ai; }

    @PostMapping("/chat")
    ApiDtos.AiChatResponse chat(@Valid @RequestBody ApiDtos.AiChatRequest input) {
        if (!chatSlot.tryAcquire()) throw new ApiFailure(HttpStatus.TOO_MANY_REQUESTS,
                "ILM AI is busy. Please retry shortly.", "AI_BUSY");
        try { return ai.chat(input); }
        finally { chatSlot.release(); }
    }

    @PostMapping("/conversations")
    AiHistoryDtos.Conversation create() { return ai.createConversation(); }

    @org.springframework.web.bind.annotation.GetMapping("/conversations")
    List<AiHistoryDtos.Conversation> list() { return ai.listConversations(); }

    @org.springframework.web.bind.annotation.GetMapping("/conversations/{id}")
    AiHistoryDtos.Detail get(@org.springframework.web.bind.annotation.PathVariable UUID id) { return ai.conversation(id); }

    @org.springframework.web.bind.annotation.DeleteMapping("/conversations/{id}")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void delete(@org.springframework.web.bind.annotation.PathVariable UUID id) { ai.deleteConversation(id); }

    @PostMapping("/conversations/{id}/cancel")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void cancel(@org.springframework.web.bind.annotation.PathVariable UUID id) { ai.cancelPending(id); }
}
