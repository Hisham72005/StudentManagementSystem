# API reference

Base URL for local development: `http://localhost:8000`.

Interactive OpenAPI documentation: `/docs`.

Protected requests must include:

```http
Authorization: Bearer <access_token>
```

## Authentication

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create a student account; role is always student |
| POST | `/api/auth/login` | Verify credentials and issue an expiring access token |
| GET | `/api/auth/me` | Return the authenticated account |

## Student directory

Staff only, except delete which is admin-only.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/students` | List students |
| POST | `/api/students` | Create a student record |
| GET | `/api/students/{student_id}` | Read a student |
| PATCH | `/api/students/{student_id}` | Update a student |
| DELETE | `/api/students/{student_id}` | Delete a student and dependent academic records |

## Courses

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/courses` | List the course catalog; any authenticated user |
| POST | `/api/courses` | Create a course; admin only |

## Enrollments

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/enrollments` | Staff see all; students see their own |
| POST | `/api/enrollments` | Enroll a student in a course for a term; staff only |
| PATCH | `/api/enrollments/{enrollment_id}` | Update status to enrolled, completed, or dropped; staff only |

Enrollment uniqueness is enforced for the combination of student, course, and term.

## Attendance

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/attendance` | Staff see all; students see their own |
| POST | `/api/attendance` | Record present, absent, late, or excused; staff only |

Only one attendance record is allowed per enrollment and session date.

## Assessment results

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/results` | Staff see all; students see their own |
| POST | `/api/results` | Publish an assessment score; staff only |

The API validates that the score is non-negative and does not exceed the positive maximum score. The response includes the calculated percentage. Each enrollment may have one record per assessment name.

## Error conventions

- `401`: missing, invalid, or expired access token.
- `403`: authenticated user lacks the required role.
- `404`: referenced record does not exist.
- `409`: duplicate email, course, enrollment, attendance, or assessment record.
- `422`: request validation failed.
