# Medrese — Project Rules

These rules are permanent and apply to every phase of development.
They must be respected by all contributors and never silently bypassed.

---

## Architecture

1. **Frontend and backend are strictly separated.**
   The frontend is a display layer only. It must never contain business logic or security decisions.

2. **Backend is the source of truth.**
   All authorization decisions, data validation, and business rules live on the backend.

3. **Client input is never trusted.**
   Every value received from the client must be treated as untrusted until validated server-side.

4. **Authorization is always checked server-side.**
   Hidden buttons, disabled fields, and missing UI elements do NOT replace server-side authorization.
   Assume any user may use DevTools, Postman, or manually crafted HTTP requests.

## Security

5. **Secrets never go to the frontend or to Git.**
   No API keys, tokens, passwords, signing secrets, or environment-specific configuration must be
   committed to version control or returned in API responses.

6. **Database is never accessed directly from the frontend.**
   All database access goes through the backend service layer.

9. **Access is denied by default.**
   Every endpoint requires explicit authorization to be granted. There is no "open unless restricted" policy.

10. **Security must never be silently weakened.**
    Security configurations must not be commented out, disabled, or bypassed to make development easier.
    Any security change must be intentional, reviewed, and documented.

## Code Design

7. **Business logic belongs in services, not controllers.**
   Controllers handle HTTP concerns only (request parsing, response formatting).
   Service classes own the application logic.

8. **DTOs are used instead of exposing entities directly.**
   Database entities must never be serialized and returned directly to clients.
   Use dedicated, purpose-built Data Transfer Objects.

## Quality

14. **Every feature must solve a real Medrese workflow.**
    Do not invent features, dashboards, analytics, or decorative UI elements that do not serve teachers or students.

15. **Code must remain readable and maintainable.**
    Prefer clarity over cleverness. Avoid unnecessary abstractions, premature optimization,
    and over-engineered frameworks. Future developers must be able to understand the code quickly.

## User Experience

11. **UI must look like a professional human-designed product.**
    The application must not look like a generic AI-generated dashboard.
    Design decisions must be deliberate and appropriate for a Medrese context.

12. **UX must be extremely simple for teachers and students.**
    Non-technical users are the primary audience. Every screen and interaction must be
    immediately understandable without documentation.

13. **Avoid unnecessary abstractions and decorative functionality.**
    No unnecessary gradients, excessive cards, random icons, fake analytics, placeholder features,
    or decorative elements that add visual noise without serving a purpose.
