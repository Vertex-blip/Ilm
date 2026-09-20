package kz.medrese.backend.mvp;

import java.io.Console;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("bootstrap")
class AdminBootstrap implements CommandLineRunner {
    private final BootstrapWriter writer;
    AdminBootstrap(BootstrapWriter writer) { this.writer = writer; }

    @Override public void run(String... args) {
        Console console = System.console();
        if (console == null) throw new IllegalStateException("Bootstrap requires an interactive console");
        String email = console.readLine("Initial admin email: ");
        String name = console.readLine("Initial admin full name: ");
        char[] password = console.readPassword("Initial admin password (12+ characters): ");
        try {
            writer.create(email, name, password);
            console.printf("Admin created. Stop this bootstrap process and start normally.%n");
        } finally {
            java.util.Arrays.fill(password, '\0');
        }
    }
}

@Service
class BootstrapWriter {
    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final AuditService audit;

    BootstrapWriter(UserRepository users, PasswordEncoder passwords, AuditService audit) {
        this.users = users;
        this.passwords = passwords;
        this.audit = audit;
    }

    @Transactional
    void create(String emailInput, String name, char[] password) {
        String email = AuthService.normalizeEmail(emailInput);
        if (users.countByRole(Role.ADMIN) != 0) throw ApiFailure.conflict("Admin already exists");
        if (email.length() > 255 || !email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) {
            throw ApiFailure.invalid("Invalid email");
        }
        if (name == null || name.trim().length() < 2 || name.trim().length() > 160 || password.length < 12) {
            throw ApiFailure.invalid("Invalid name or password");
        }
        User admin = new User();
        admin.email = email;
        admin.fullName = name.trim();
        admin.passwordHash = passwords.encode(new String(password));
        admin.role = Role.ADMIN;
        admin.status = AccountStatus.ACTIVE;
        users.save(admin);
        audit.record(null, "USER_CREATED", "USER", admin.id);
    }
}
