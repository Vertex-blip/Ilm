package kz.medrese.backend.mvp;

import org.springframework.http.HttpStatus;

public class ApiFailure extends RuntimeException {
    final HttpStatus status;
    ApiFailure(HttpStatus status, String message) { super(message); this.status = status; }
    static ApiFailure forbidden() { return new ApiFailure(HttpStatus.FORBIDDEN, "Access denied"); }
    static ApiFailure missing() { return new ApiFailure(HttpStatus.NOT_FOUND, "Resource not found"); }
    static ApiFailure invalid(String message) { return new ApiFailure(HttpStatus.BAD_REQUEST, message); }
    static ApiFailure conflict(String message) { return new ApiFailure(HttpStatus.CONFLICT, message); }
    static ApiFailure unavailable(String message) { return new ApiFailure(HttpStatus.SERVICE_UNAVAILABLE, message); }
    public HttpStatus status() { return status; }
}
