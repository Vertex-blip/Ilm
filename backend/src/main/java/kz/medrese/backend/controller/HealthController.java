package kz.medrese.backend.controller;

import kz.medrese.backend.dto.HealthResponseDto;
import kz.medrese.backend.mvp.AiProvider;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public health check endpoint.
 *
 * Returns a simple status indicator confirming the application is running
 * and whether ILM AI provider is configured.
 * Does not expose any secrets, tokens, or sensitive server information.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

    private final ObjectProvider<AiProvider> aiProvider;

    public HealthController(ObjectProvider<AiProvider> aiProvider) {
        this.aiProvider = aiProvider;
    }

    @GetMapping("/health")
    public ResponseEntity<HealthResponseDto> health() {
        AiProvider provider = aiProvider.getIfAvailable();
        boolean configured = provider != null && provider.isConfigured();
        return ResponseEntity.ok(HealthResponseDto.up(configured));
    }
}
