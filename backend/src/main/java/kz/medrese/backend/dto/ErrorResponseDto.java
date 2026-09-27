package kz.medrese.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

/**
 * Standard error response body returned by the GlobalExceptionHandler.
 *
 * Intentionally contains no stack traces, class names, server paths,
 * or internal implementation details.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorResponseDto(
        Instant timestamp,
        int status,
        String error,
        String message,
        String code
) {
    public static ErrorResponseDto of(int status, String error, String message) {
        return new ErrorResponseDto(Instant.now(), status, error, message, null);
    }

    public static ErrorResponseDto of(int status, String error, String message, String code) {
        return new ErrorResponseDto(Instant.now(), status, error, message, code);
    }
}
