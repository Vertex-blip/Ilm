package kz.medrese.backend.mvp;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.web.filter.OncePerRequestFilter;

class ActiveAccountFilter extends OncePerRequestFilter {
    private final UserRepository users;
    private final UserDetailsService details;

    ActiveAccountFilter(UserRepository users, UserDetailsService details) {
        this.users = users;
        this.details = details;
    }

    @Override protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                               FilterChain chain) throws ServletException, IOException {
        Authentication current = SecurityContextHolder.getContext().getAuthentication();
        if (current != null && current.isAuthenticated() && current.getPrincipal() instanceof UserDetails principal) {
            User user = users.findByEmail(principal.getUsername()).orElse(null);
            if (user == null || user.status == AccountStatus.BLOCKED) {
                if (request.getSession(false) != null) request.getSession(false).invalidate();
                SecurityContextHolder.clearContext();
                response.setStatus(403);
                response.setContentType("application/json");
                response.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Access denied\"}");
                return;
            }
            if (user.mustChangePassword && !request.getRequestURI().equals("/api/auth/change-password")
                    && !request.getRequestURI().equals("/api/auth/logout")
                    && !request.getRequestURI().equals("/api/auth/me")
                    && !request.getRequestURI().equals("/api/auth/csrf")) {
                response.setStatus(403);
                response.setContentType("application/json");
                response.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Password change required\"}");
                return;
            }
            UserDetails refreshed = details.loadUserByUsername(user.email);
            SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                    refreshed, null, refreshed.getAuthorities()));
        }
        chain.doFilter(request, response);
    }
}
