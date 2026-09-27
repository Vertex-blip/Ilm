package kz.medrese.backend.exception;

import kz.medrese.backend.dto.ErrorResponseDto;
import kz.medrese.backend.mvp.ApiFailure;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Centralized exception handler for application-level exceptions.
 *
 * Important: this handler covers exceptions thrown within the Spring MVC layer.
 * Exceptions raised inside Spring Security filters (e.g. 401/403 on denied endpoints)
 * are handled by Spring Security itself and do not pass through this handler.
 * Those responses are controlled by server.error.* settings in application.yml.
 *
 * No stack traces, class names, server paths, or internal details are returned to clients.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponseDto> handleUploadTooLarge(Exception ex) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(ErrorResponseDto.of(413, "Payload Too Large", "Photo must be no larger than 2 MB", "UPLOAD_TOO_LARGE"));
    }

    @ExceptionHandler(ApiFailure.class)
    public ResponseEntity<ErrorResponseDto> handleApi(ApiFailure ex) {
        return ResponseEntity.status(ex.status()).body(ErrorResponseDto.of(
                ex.status().value(), ex.status().getReasonPhrase(), ex.getMessage(), ex.code()));
    }

    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class,
            IllegalArgumentException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<ErrorResponseDto> handleBadRequest(Exception ex) {
        return ResponseEntity.badRequest().body(ErrorResponseDto.of(400, "Bad Request", "Invalid request"));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponseDto> handleConflict(DataIntegrityViolationException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(ErrorResponseDto.of(409, "Conflict", "Request conflicts with existing data"));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponseDto> handleUnexpectedException(Exception ex) {
        return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ErrorResponseDto.of(
                        HttpStatus.INTERNAL_SERVER_ERROR.value(),
                        "Internal Server Error",
                        "An unexpected error occurred. Please try again later."
                ));
    }
}
