# Architecture and design notes

## Component boundaries

- **React client:** login/register, role-aware navigation, forms, and academic tables. It sends JSON requests and attaches the bearer token to protected requests.
- **FastAPI routes:** validate input through Pydantic, authenticate requests, enforce role rules, and coordinate database operations.
- **Security module:** Argon2 password hashing and signed, expiring JWT access tokens.
- **Dependencies:** decode and verify each JWT, load the current user from the database, and check the current database role. Authorization does not trust a role supplied by the browser.
- **SQLAlchemy models:** relational entities and foreign-key constraints.
- **Alembic:** versioned schema changes, applied before the API starts in the Docker image.
- **PostgreSQL:** persistent application data.

## Academic relationships

```text
User 0..1 ─── 0..1 Student
                 |
                 | 1
                 |
                 | *
             Enrollment * ─── 1 Course
                 |
          ┌──────┴──────┐
          |             |
          *             *
   AttendanceRecord  AssessmentResult
```

A student's account is associated with the academic student record by normalized email matching. This keeps public registration from being able to choose a student ID or privileged role. Staff create the student record; a student account with the same email can then read that student's enrollments, attendance, and results.

## Authorization model

- Public registration always creates the `student` role.
- Admin accounts are provisioned with a private command-line bootstrap, not a public endpoint.
- Admin and instructor users can manage academic records.
- Only admins can create courses and delete student records.
- Student requests are scoped to the student record matching their account email.
- Protected routes resolve the user from the database on each request, so changing a stored role takes effect without trusting stale client-side role values.

## Token lifecycle

1. The user submits email and password to the login endpoint over HTTPS in a hosted deployment.
2. The server verifies the Argon2 password hash.
3. The server issues a signed JWT with a subject, issue time, role claim, and expiration.
4. The browser keeps the access token in memory and sends it as a bearer token.
5. The API verifies signature and expiry, loads the user record, then applies route-specific role and ownership checks.
6. The demo token is lost on page refresh; the user signs in again.

This educational client does not implement refresh-token rotation or revocation. Before production, use a reviewed server-managed session or refresh-token design, apply rate limits, use HTTPS, add audit logs, and complete a privacy/security review.

## Data integrity

- Unique email and student number constraints protect identity records.
- Unique course codes protect the catalog.
- A student can have one enrollment per course and term.
- One attendance record is allowed per enrollment per date.
- One result is allowed per enrollment and assessment name.
- Foreign keys cascade dependent academic records when an enrollment, student, or course is deleted.
- Pydantic validates IDs, lengths, date/status values, and score ranges before persistence.

## Migration strategy

- `0001_initial` represents the original users, students, and courses schema.
- `0002_academic_workflows` adds enrollment, attendance, and assessment tables.
- Fresh databases run `alembic upgrade head`.
- Existing databases created by the earlier pre-Alembic MVP should be backed up, stamped at `0001_initial`, and then upgraded to head. See the root README for the exact one-time command.
