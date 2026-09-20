package kz.medrese.backend.dto;

import java.time.Instant;

/**
 * Standard error response body returned by the GlobalExceptionHandler.
 *
 * Intentionally contains no stack traces, class names, server paths,
 * or internal implementation details.
 */
public record ErrorResponseDto(
        Instant timestamp,
        int status,
        String error,
        String message
) {
    public static ErrorResponseDto of(int status, String error, String message) {
        return new ErrorResponseDto(Instant.now(), status, error, message);
    }
}
