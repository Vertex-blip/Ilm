package kz.medrese.backend.mvp;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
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

@Configuration
@EnableWebSecurity
class SecurityConfig {
    @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }

    @Bean UserDetailsService userDetailsService(UserRepository users) {
        return email -> {
            User user = users.findByEmail(email).orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
            return org.springframework.security.core.userdetails.User.withUsername(user.email)
                    .password(user.passwordHash)
                    .roles(user.status == AccountStatus.ACTIVE ? user.role.name() : "PENDING")
                    .disabled(user.status == AccountStatus.BLOCKED)
                    .build();
        };
    }

    @Bean AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean SecurityFilterChain securityFilterChain(HttpSecurity http, UserRepository users,
                                                 UserDetailsService details,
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
                .requestMatchers(HttpMethod.POST, "/api/auth/register", "/api/auth/login").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/logout").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/auth/change-password").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/teacher/groups").hasRole("TEACHER")
                .requestMatchers(HttpMethod.POST, "/api/ai/chat").hasRole("TEACHER")
                .requestMatchers(HttpMethod.GET, "/api/auth/me", "/api/students/me").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/students/me/lessons", "/api/students/me/quran-progress", "/api/students/me/tasks",
                        "/api/stats/me").hasRole("STUDENT")
                .requestMatchers(HttpMethod.GET, "/api/students", "/api/students/**", "/api/stats").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/students/**").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/students/**").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/students/**").hasAnyRole("TEACHER", "ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/admin/teachers").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/admin/teachers/*").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/admin/users", "/api/admin/users/*",
                        "/api/admin/teachers/*/groups").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/admin/teachers/*/groups").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/admin/users/*/status",
                        "/api/admin/users/*/role").hasRole("ADMIN")
                .anyRequest().denyAll())
            .exceptionHandling(errors -> errors
                    .authenticationEntryPoint((request, response, exception) -> deny(response))
                    .accessDeniedHandler((request, response, exception) -> deny(response)))
            .addFilterBefore(new ActiveAccountFilter(users, details), AuthorizationFilter.class)
            .formLogin(form -> form.disable())
            .httpBasic(basic -> basic.disable());
        return http.build();
    }

    private static void deny(HttpServletResponse response) throws IOException {
        response.setStatus(403);
        response.setContentType("application/json");
        response.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Access denied\"}");
    }
}
