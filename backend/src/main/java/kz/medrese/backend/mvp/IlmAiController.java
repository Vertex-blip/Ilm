package kz.medrese.backend.mvp;

import jakarta.validation.Valid;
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
}
