package kz.medrese.backend.mvp;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.CredentialsContainer;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.filter.OncePerRequestFilter;

class ActiveAccountFilter extends OncePerRequestFilter {
    static final String CURRENT_USER_VIEW_ATTRIBUTE = ActiveAccountFilter.class.getName() + ".currentUserView";
    private final UserRepository users;
    ActiveAccountFilter(UserRepository users) {
        this.users = users;
    }

    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                               FilterChain chain) throws ServletException, IOException {
        Authentication current = SecurityContextHolder.getContext().getAuthentication();
        if (current != null && current.isAuthenticated() && current.getPrincipal() instanceof UserDetails principal) {
            User user = users.findByEmail(principal.getUsername()).orElse(null);
            if (user == null || user.status == AccountStatus.BLOCKED) {
                if (request.getSession(false) != null) request.getSession(false).invalidate();
                SecurityContextHolder.clearContext();
                if (user == null) SecurityConfig.error(response, 401, "Unauthorized", "Session expired", "SESSION_EXPIRED");
                else SecurityConfig.error(response, 403, "Forbidden", "Account access revoked", "ACCOUNT_BLOCKED");
                return;
            }
            if (user.mustChangePassword && !request.getRequestURI().equals("/api/auth/change-password")
                    && !request.getRequestURI().equals("/api/auth/logout")
                    && !request.getRequestURI().equals("/api/auth/me")
                    && !request.getRequestURI().equals("/api/auth/csrf")) {
                SecurityConfig.error(response, 403, "Forbidden", "Password change required", "PASSWORD_CHANGE_REQUIRED");
                return;
            }
            // Use the account checked above: roles and status are still reloaded on every request.
            UserDetails refreshed = SecurityConfig.userDetails(user);
            if (refreshed instanceof CredentialsContainer credentials) credentials.eraseCredentials();
            SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                    refreshed, null, refreshed.getAuthorities()));
            // Reuse this request's validated account for session restoration without another database read.
            request.setAttribute(CURRENT_USER_VIEW_ATTRIBUTE, AuthService.view(user));
        }
        chain.doFilter(request, response);
    }
}
