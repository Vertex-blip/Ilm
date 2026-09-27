package kz.medrese.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Response body for GET /api/health.
 *
 * Intentionally minimal: exposes application status and safe AI configuration presence.
 * Does not expose Java version, server paths, hostname, secrets, or implementation details.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record HealthResponseDto(String status, Boolean aiConfigured) {

    public static HealthResponseDto up() {
        return new HealthResponseDto("UP", null);
    }

    public static HealthResponseDto up(boolean aiConfigured) {
        return new HealthResponseDto("UP", aiConfigured);
    }
}
