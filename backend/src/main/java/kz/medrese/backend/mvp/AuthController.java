package kz.medrese.backend.mvp;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.CredentialsContainer;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    private final AuthService auth;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contexts;
    private final AuthRateLimiter limiter;
    private final AuditService audit;

    AuthController(AuthService auth, AuthenticationManager authenticationManager,
                   SecurityContextRepository contexts, AuthRateLimiter limiter, AuditService audit) {
        this.auth = auth;
        this.authenticationManager = authenticationManager;
        this.contexts = contexts;
        this.limiter = limiter;
        this.audit = audit;
    }

    @GetMapping("/csrf")
    Map<String, String> csrf(CsrfToken token) { return Map.of("token", token.getToken()); }

    @PostMapping("/register")
    ResponseEntity<ApiDtos.UserView> register(@Valid @RequestBody ApiDtos.Register input,
                                               HttpServletRequest request) {
        limiter.check("register:" + request.getRemoteAddr(), 5, Duration.ofHours(1));
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.register(input));
    }

    @PostMapping("/login")
    ApiDtos.UserView login(@Valid @RequestBody ApiDtos.Login input, HttpServletRequest request,
                            HttpServletResponse response) {
        String email = AuthService.normalizeEmail(input.email());
        limiter.check("login-ip:" + request.getRemoteAddr(), 30, Duration.ofMinutes(15));
        limiter.check("login-user:" + email, 10, Duration.ofMinutes(15));
        Authentication authenticated;
        try {
            authenticated = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, input.password()));
        } catch (AuthenticationException ex) {
            audit.record(null, "LOGIN_FAILED", null, null);
            throw new ApiFailure(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authenticated);
        SecurityContextHolder.setContext(context);
        User user = auth.current();
        if (!(authenticated.getPrincipal() instanceof SecurityConfig.LoginPrincipal principal)
                || !user.id.equals(principal.accountId) || user.status == AccountStatus.BLOCKED) {
            SecurityContextHolder.clearContext();
            throw new ApiFailure(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }
        var session = request.getSession(true);
        request.changeSessionId();
        session.setAttribute(ActiveAccountFilter.SESSION_ACCOUNT_ID, user.id);
        // Login changes authentication state; the next mutation must use a fresh CSRF token.
        new HttpSessionCsrfTokenRepository().saveToken(null, request, response);
        var storedPrincipal = SecurityConfig.userDetails(user);
        if (storedPrincipal instanceof CredentialsContainer credentials) credentials.eraseCredentials();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(
                storedPrincipal, null, storedPrincipal.getAuthorities()));
        contexts.saveContext(context, request, response);
        audit.record(user.id, "LOGIN_SUCCESS", "USER", user.id);
        return AuthService.view(user);
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        new SecurityContextLogoutHandler().logout(request, response,
                SecurityContextHolder.getContext().getAuthentication());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    ApiDtos.UserView me(HttpServletRequest request) {
        Object currentUser = request.getAttribute(ActiveAccountFilter.CURRENT_USER_VIEW_ATTRIBUTE);
        return currentUser instanceof ApiDtos.UserView view ? view : AuthService.view(auth.current());
    }

    @PostMapping("/change-password")
    ApiDtos.UserView changePassword(@Valid @RequestBody ApiDtos.ChangePassword input) {
        return auth.changePassword(input);
    }
}
