package kz.medrese.backend.mvp;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;

@Configuration
@EnableWebSecurity
class SecurityConfig {
    @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }

    @Bean UserDetailsService userDetailsService(UserRepository users) {
        return email -> {
            User user = users.findByEmail(email).orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
            return new LoginPrincipal(user, userDetails(user));
        };
    }

    // Used only while authenticating. JDBC sessions still serialize Spring's standard principal.
    static final class LoginPrincipal extends org.springframework.security.core.userdetails.User {
        final Long accountId;

        LoginPrincipal(User account, UserDetails details) {
            super(details.getUsername(), details.getPassword(), details.isEnabled(),
                    true, true, true, details.getAuthorities());
            accountId = account.id;
        }
    }

    static UserDetails userDetails(User user) {
        return org.springframework.security.core.userdetails.User.withUsername(user.email)
                .password(user.passwordHash)
                .roles(user.status == AccountStatus.ACTIVE ? user.role.name() : "PENDING")
                .disabled(user.status == AccountStatus.BLOCKED)
                .build();
    }

    @Bean AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean SecurityFilterChain securityFilterChain(HttpSecurity http, UserRepository users,
                                                 SecurityContextRepository contextRepository) throws Exception {
        HttpSessionCsrfTokenRepository csrfRepository = new HttpSessionCsrfTokenRepository();
        csrfRepository.setHeaderName("X-CSRF-TOKEN");
        http
            .securityContext(context -> context.securityContextRepository(contextRepository))
            .headers(headers -> headers
                .frameOptions(frame -> frame.disable())
                .contentSecurityPolicy(csp -> csp
                    .policyDirectives("frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://t.me https://*.t.me")
                )
            )
            .csrf(csrf -> csrf.csrfTokenRepository(csrfRepository)
                    .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, "/api/health", "/api/auth/csrf").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login",
                        "/api/auth/recovery/start", "/api/auth/recovery/email/complete",
                        "/api/auth/recovery/sms/complete").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/logout").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/auth/change-password").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/teacher/groups").hasRole("TEACHER")
                .requestMatchers(HttpMethod.GET, "/api/teacher/profile", "/api/teacher/profile/avatar").hasRole("TEACHER")
                .requestMatchers(HttpMethod.PUT, "/api/teacher/profile").hasRole("TEACHER")
                .requestMatchers(HttpMethod.POST, "/api/teacher/profile/avatar").hasRole("TEACHER")
                .requestMatchers(HttpMethod.DELETE, "/api/teacher/profile/avatar").hasRole("TEACHER")
                .requestMatchers(HttpMethod.POST, "/api/ai/chat").hasRole("TEACHER")
                .requestMatchers(HttpMethod.GET, "/api/ai/conversations", "/api/ai/conversations/*").hasRole("TEACHER")
                .requestMatchers(HttpMethod.POST, "/api/ai/conversations").hasRole("TEACHER")
                .requestMatchers(HttpMethod.DELETE, "/api/ai/conversations/*").hasRole("TEACHER")
                .requestMatchers(HttpMethod.POST, "/api/ai/conversations/*/cancel").hasRole("TEACHER")
                .requestMatchers(HttpMethod.GET, "/api/students/me/study-plans").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, "/api/auth/me", "/api/students/me").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/students/me/lessons", "/api/students/me/quran-progress", "/api/students/me/tasks",
                        "/api/stats/me").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, "/api/students", "/api/students/**", "/api/stats").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/students/**").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/students/**").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/students/**").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/admin/teachers").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/admin/teachers/*/temporary-password").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/admin/teachers/*").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/admin/teachers/*").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/admin/users", "/api/admin/users/*",
                        "/api/admin/teachers/*/groups", "/api/admin/teachers/*/recovery-contact").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/admin/teachers/*/groups",
                        "/api/admin/teachers/*/recovery-contact").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/admin/users/*/status",
                        "/api/admin/users/*/role").hasRole("ADMIN")
                .anyRequest().denyAll())
            .exceptionHandling(errors -> errors
                    .authenticationEntryPoint((request, response, exception) ->
                            error(response, 401, "Unauthorized", "Session expired", "SESSION_EXPIRED"))
                    .accessDeniedHandler((request, response, exception) -> {
                        Authentication current = SecurityContextHolder.getContext().getAuthentication();
                        boolean authenticated = current != null && current.isAuthenticated()
                                && !(current instanceof AnonymousAuthenticationToken);
                        boolean publicAuth = request.getRequestURI().equals("/api/auth/login")
                                || request.getRequestURI().equals("/api/auth/register")
                                || request.getRequestURI().startsWith("/api/auth/recovery/");
                        if (!authenticated && !publicAuth) {
                            error(response, 401, "Unauthorized", "Session expired", "SESSION_EXPIRED");
                        } else if (exception instanceof CsrfException) {
                            error(response, 403, "Forbidden", "Refresh the security token and try again", "CSRF_INVALID");
                        } else {
                            error(response, 403, "Forbidden", "Access denied", "ACCESS_DENIED");
                        }
                    }))
            .requestCache(cache -> cache.disable())
            .addFilterBefore(new ActiveAccountFilter(users), AuthorizationFilter.class)
            .logout(logout -> logout.disable())
            .formLogin(form -> form.disable())
            .httpBasic(basic -> basic.disable());
        return http.build();
    }

    static void error(HttpServletResponse response, int status, String error, String message, String code) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setHeader("Cache-Control", "no-store");
        response.getWriter().write("{\"status\":" + status + ",\"error\":\"" + error
                + "\",\"message\":\"" + message + "\",\"code\":\"" + code + "\"}");
    }
}
