package kz.medrese.backend.mvp;

import org.springframework.http.HttpStatus;

public class ApiFailure extends RuntimeException {
    final HttpStatus status;
    final String code;

    public ApiFailure(HttpStatus status, String message) {
        this(status, message, null);
    }

    public ApiFailure(HttpStatus status, String message, String code) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public static ApiFailure forbidden() { return new ApiFailure(HttpStatus.FORBIDDEN, "Access denied"); }
    public static ApiFailure missing() { return new ApiFailure(HttpStatus.NOT_FOUND, "Resource not found"); }
    public static ApiFailure invalid(String message) { return new ApiFailure(HttpStatus.BAD_REQUEST, message); }
    public static ApiFailure conflict(String message) { return new ApiFailure(HttpStatus.CONFLICT, message); }
    public static ApiFailure unavailable(String message) { return new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, message, "AI_PROVIDER_UNAVAILABLE"); }
    public static ApiFailure unavailable(String message, String code) { return new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, message, code); }

    public HttpStatus status() { return status; }
    public String code() { return code; }
}
