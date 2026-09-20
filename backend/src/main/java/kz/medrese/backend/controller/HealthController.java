package kz.medrese.backend.controller;

import kz.medrese.backend.dto.HealthResponseDto;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public health check endpoint.
 *
 * Returns a simple status indicator confirming the application is running.
 * Does not expose any sensitive server information.
 */
@RestController
@RequestMapping("/api")
public class HealthController {

    @GetMapping("/health")
    public ResponseEntity<HealthResponseDto> health() {
        return ResponseEntity.ok(HealthResponseDto.up());
    }
}
