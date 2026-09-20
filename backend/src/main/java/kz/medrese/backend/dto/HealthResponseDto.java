package kz.medrese.backend.dto;

/**
 * Response body for GET /api/health.
 *
 * Intentionally minimal: exposes only the application status.
 * Does not expose Java version, server paths, hostname, or implementation details.
 */
public record HealthResponseDto(String status) {

    public static HealthResponseDto up() {
        return new HealthResponseDto("UP");
    }
}
