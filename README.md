# Medrese

## ILM AI backend

Teacher-only natural-language requests are accepted at `POST /api/ai/chat`. The backend sends only
safe function definitions and tool results to Groq; Groq never receives database credentials or direct
database access. Exact page/date allocation is calculated in Java.

Runtime configuration (backend secrets/environment only):

- `GROQ_API_KEY` — required to call Groq; never expose it to the frontend.
- `GROQ_MODEL` — optional, defaults to `openai/gpt-oss-120b` (custom tool calling enabled).
- `GROQ_BASE_URL` and `GROQ_TIMEOUT_SECONDS` — optional provider settings.

A production-oriented application for managing Medrese (Islamic school) workflows —
designed to be simple, secure, and usable by teachers and students.

---

## Project Structure

```
Medrese.app/
├── backend/          Spring Boot REST API
├── PROJECT_RULES.md  Permanent architectural and security rules
└── README.md         This file
```

Frontend will be added in a later phase.

---

## Backend

**Technology:**
- Java 17
- Spring Boot 3.5.16
- Maven (via Maven Wrapper — no global Maven installation required)
- REST API
- Spring Data JPA, PostgreSQL JDBC Driver, and Flyway

**Base package:** `kz.medrese.backend`

---

## Running the Backend (Windows)

Set these environment variables in the shell that starts the backend. Obtain the JDBC connection details from your Supabase project's **Connect** dialog. Use the **Session pooler** on port `5432`, or the direct connection on port `5432` if your environment supports its IP address. The transaction pooler on port `6543` is unsuitable for Hibernate's prepared statements. Require TLS in the JDBC URL.

| Variable | Value |
| --- | --- |
| `DB_URL` | JDBC URL, for example `jdbc:postgresql://<host>:5432/postgres?sslmode=require` |
| `DB_USERNAME` | Database username shown by Supabase for that connection |
| `DB_PASSWORD` | Database password stored outside this repository |

For example, in PowerShell, set the variables for the current session without putting their values in a tracked file:

```powershell
$env:DB_URL = 'jdbc:postgresql://<host>:5432/postgres?sslmode=require'
$env:DB_USERNAME = '<database-username>'
$env:DB_PASSWORD = '<database-password>'
cd backend
.\mvnw.cmd spring-boot:run
```

For a deployed backend, configure the same three environment variables in the deployment environment. Keep them server side. The frontend communicates only with Spring Boot and never connects to Supabase.

Flyway reads SQL migrations from `backend/src/main/resources/db/migration/` and owns schema changes. Migration `V1__mvp_schema.sql` creates the private `medrese` schema, eight MVP tables, constraints, indexes, and exactly two groups. Hibernate uses `ddl-auto: validate` and will not create or update tables. Startup requires valid database settings and a reachable PostgreSQL database. Do not expose the `medrese` schema through Supabase Data API settings.

To start from Command Prompt after setting the variables there, navigate to `backend/` and run:

```cmd
cd backend
mvnw.cmd spring-boot:run
```

The application starts on **http://localhost:8080**.

---

## Running Tests

```cmd
cd backend
mvnw.cmd clean test
```

---

## Building a JAR

```cmd
cd backend
mvnw.cmd clean package
```

The artifact is produced in `backend/target/backend-0.0.1-SNAPSHOT.jar`.

---

## Verifying the Health Endpoint

After starting the backend, send a GET request to:

```
GET http://localhost:8080/api/health
```

Expected response — HTTP 200:

```json
{
  "status": "UP"
}
```

**Using PowerShell:**
```powershell
Invoke-WebRequest -Uri http://localhost:8080/api/health -Method GET | Select-Object -ExpandProperty Content
```

**Using curl:**
```bash
curl http://localhost:8080/api/health
```

---

## Initial administrator

There is no public administrator registration or default password. After configuring the three database environment variables and building the JAR, create the first administrator once in an interactive terminal:

```powershell
cd backend
java -jar target/backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=bootstrap --spring.main.web-application-type=none
```

The command prompts for email, name, and password without echoing the password. It refuses to create another administrator if one already exists. The process exits after creation. Start the backend normally afterward.

## Authentication and API

Authentication uses server-side sessions. The session cookie is HttpOnly and SameSite=Lax. Clients first call `GET /api/auth/csrf` and send the returned `token` in the `X-CSRF-TOKEN` header on every POST, PUT, PATCH, or DELETE request, including register, login, and logout. Cookies must be sent on subsequent requests. Serve the frontend and API from the same site through a reverse proxy; configure HTTPS on the public entry point. Do not put credentials or session IDs in localStorage.

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | `/api/health`, `/api/auth/csrf` | Public |
| POST | `/api/auth/register`, `/api/auth/login` | Public with CSRF |
| POST | `/api/auth/logout` | Signed in with CSRF |
| GET | `/api/auth/me`, `/api/students/me` | Signed in, including pending students |
| GET | `/api/students/me/lessons`, `/api/students/me/quran-progress`, `/api/stats/me` | Active student, own data only |
| GET | `/api/students`, `/api/students/{id}` | Admin or teacher authorized for that student |
| POST | `/api/students/{id}/approve` | Admin or teacher assigned to requested group |
| PUT | `/api/students/{id}/group` | Admin or teacher assigned to old and new groups |
| GET | `/api/students/{id}/lessons`, `/api/students/{id}/quran-progress`, `/api/students/{id}/notes` | Admin or authorized teacher |
| PUT | `/api/students/{id}/lessons/{date}` | Admin or authorized teacher |
| POST, PUT | `/api/students/{id}/quran-progress[/{progressId}]` | Admin or authorized teacher |
| POST | `/api/students/{id}/notes` | Admin or authorized teacher |
| GET | `/api/stats` | Admin or authorized teacher; counts cover visible students only |
| POST | `/api/admin/teachers` | Admin |
| GET | `/api/admin/users`, `/api/admin/users/{id}`, `/api/admin/teachers/{id}/groups` | Admin |
| PUT | `/api/admin/teachers/{id}/groups` | Admin |
| PATCH | `/api/admin/users/{id}/status`, `/api/admin/users/{id}/role` | Admin |

Registration always creates a pending student without a group. An admin assigns a teacher's groups using `{"groupCodes":["GROUP_1"]}` or both group codes; until then, that teacher cannot manage students. Approval uses `{"groupCode":"GROUP_1"}` or `GROUP_2`. Teachers with an assigned group can see pending applications and approve them only into their assigned group. A teacher can manage an active student only while assigned to that student's current group. Students cannot access private teacher notes. User roles are immutable for student accounts; administrators may change teacher/admin roles but cannot change their own role.

Unknown endpoints remain denied by default. There is no default Spring-generated user. Passwords use BCrypt, and neither hashes nor secrets are returned by the API.
