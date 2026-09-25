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
        String email;
        String name;
        char[] password;
        if (console != null) {
            email = console.readLine("Initial admin email: ");
            name = console.readLine("Initial admin full name: ");
            password = console.readPassword("Initial admin password (12+ characters): ");
        } else {
            try {
                java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(System.in));
                System.out.print("Initial admin email: ");
                email = reader.readLine();
                System.out.print("Initial admin full name: ");
                name = reader.readLine();
                System.out.print("Initial admin password (12+ characters): ");
                String passStr = reader.readLine();
                password = passStr != null ? passStr.toCharArray() : new char[0];
            } catch (java.io.IOException ex) {
                throw new IllegalStateException("Failed to read admin bootstrap credentials", ex);
            }
        }
        try {
            writer.create(email, name, password);
            if (console != null) {
                console.printf("Admin created. Stop this bootstrap process and start normally.%n");
            } else {
                System.out.println("Admin created. Stop this bootstrap process and start normally.");
            }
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
