# Student Management System

[![Build and test](https://github.com/Hisham72005/StudentManagementSystem/actions/workflows/ci.yml/badge.svg)](https://github.com/Hisham72005/StudentManagementSystem/actions/workflows/ci.yml)
[![Python](https://img.shields.io/badge/Python-3.12-blue?logo=python&logoColor=white)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

A full-stack academic records application built as a practical Computer Science & Engineering portfolio project.

**Status:** Feature-complete academic MVP. Includes authentication, role-based access, student and course management, enrollment, attendance, assessment results, database migrations, automated tests, and a Render deployment blueprint. It is an educational portfolio project, not an institution-approved production system.

## Features

### Accounts and access control
- Student self-registration and sign-in.
- Argon2 password hashing and expiring signed JWT access tokens.
- Server-side role checks for student, instructor, and administrator roles.
- Public registration cannot assign privileged roles.
- Students can view their own academic records when their account email matches their student record.

### Academic administration
- Student directory with create, read, update, and delete operations.
- Course catalog with course creation restricted to administrators.
- Course enrollment by student, course, and term.
- Enrollment status management: enrolled, completed, or dropped.
- Attendance tracking: present, absent, late, or excused.
- Assessment results with score, maximum score, and calculated percentage.
- Duplicate enrollment, attendance, and assessment records are rejected.

### Engineering quality
- React + TypeScript responsive interface.
- FastAPI REST API with request validation and OpenAPI docs.
- PostgreSQL persistence through SQLAlchemy 2.
- Versioned database schema migrations with Alembic.
- Pytest API and authorization tests.
- GitHub Actions for migrations, backend tests, and frontend production build.
- Docker Compose local environment and Render deployment blueprint.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Backend | Python 3.12, FastAPI, Pydantic |
| Persistence | PostgreSQL, SQLAlchemy 2, psycopg |
| Authentication | Argon2, PyJWT, FastAPI dependencies |
| Migrations | Alembic |
| Testing | Pytest, FastAPI TestClient |
| CI/CD | GitHub Actions |
| Local development | Docker Compose |
| Deployment template | Render Blueprint |

## Architecture

```text
React + TypeScript browser app
          |
          | HTTPS / JSON / Bearer access token
          v
FastAPI
  ├── /api/auth         registration, login, current user
  ├── /api/students     student directory (staff)
  ├── /api/courses      course catalog
  ├── /api/enrollments  course registration and status
  ├── /api/attendance   class attendance
  └── /api/results      assessment scores
          |
          v
SQLAlchemy 2 + Alembic
          |
          v
PostgreSQL
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/API.md](docs/API.md).

## Quick start with Docker

Requirements: Docker Desktop or Docker Engine with the Compose plugin.

1. Clone the repository and create your local environment file:

   ```sh
   git clone https://github.com/Hisham72005/StudentManagementSystem.git
   cd StudentManagementSystem
   cp .env.example .env
   ```

2. Edit `.env`. Replace `SECRET_KEY` and `ADMIN_PASSWORD` with strong, unique values. Keep this file private and never commit it.

3. Start the database, API, and frontend:

   ```sh
   docker compose up --build
   ```

   The backend container runs `alembic upgrade head` before starting the API.

4. Create the first administrator account:

   ```sh
   docker compose exec backend python -m app.create_admin
   ```

5. Open:
   - Frontend: http://localhost:5173
   - API documentation: http://localhost:8000/docs
   - Health check: http://localhost:8000/api/health

6. Sign in as the administrator. Create courses and student records, then create enrollments, attendance entries, and assessment results.

### Existing local database created by the earlier MVP

If you already ran the earlier version that created the `users`, `students`, and `courses` tables directly, baseline that existing schema once before starting the new migration-enabled container:

```sh
docker compose run --rm backend alembic stamp 0001_initial
docker compose up --build
```

Do this only for an existing database whose three core tables match the original MVP schema. Back up any data before changing schema history.

## Run locally without Docker

### Backend

Requires Python 3.12+ and PostgreSQL.

```sh
cd backend
python -m venv .venv
# Linux/macOS:
source .venv/bin/activate
# Windows PowerShell:
# .venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
```

Set `DATABASE_URL` and `SECRET_KEY` in `backend/.env`, then run:

```sh
alembic upgrade head
uvicorn app.main:app --reload
```

Create an administrator after the migration:

```sh
python -m app.create_admin
```

### Frontend

```sh
cd frontend
npm install
npm run dev
```

The frontend calls `http://localhost:8000` by default. Set `VITE_API_BASE_URL` for a different API origin.

## Roles and permissions

| Capability | Student | Instructor | Admin |
|---|:---:|:---:|:---:|
| Register / sign in | Yes | Admin-provisioned | Admin-provisioned |
| View course catalog | Yes | Yes | Yes |
| View own enrollments, attendance, results | Yes | — | — |
| Manage student directory | No | Yes | Yes |
| Create course | No | No | Yes |
| Create/update enrollment | No | Yes | Yes |
| Record attendance | No | Yes | Yes |
| Publish assessment results | No | Yes | Yes |
| Delete student record | No | No | Yes |

Student record access is associated by matching the normalized account email with the student record email. Staff roles are not granted through public registration.

## API overview

All protected routes require `Authorization: Bearer <access_token>`.

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET / POST | `/api/students` | Staff |
| GET / PATCH / DELETE | `/api/students/{id}` | Staff / admin for delete |
| GET / POST | `/api/courses` | Authenticated / admin for create |
| GET / POST | `/api/enrollments` | Own / staff |
| PATCH | `/api/enrollments/{id}` | Staff |
| GET / POST | `/api/attendance` | Own / staff |
| GET / POST | `/api/results` | Own / staff |

The interactive OpenAPI interface is available at `/docs` when the backend is running.

## Database model

- **User:** email, full name, Argon2 password hash, role.
- **Student:** student number, name, email, department, semester, optional phone, optional linked user.
- **Course:** code, title, credits, department.
- **Enrollment:** student, course, term, and status; one enrollment per student/course/term.
- **AttendanceRecord:** enrollment, session date, and attendance status; one record per enrollment/date.
- **AssessmentResult:** enrollment, assessment name, score, and maximum score; one result per enrollment/assessment.

## Tests and checks

Backend tests and migrations:

```sh
cd backend
pip install -r requirements.txt
alembic upgrade head
pytest -q
```

Frontend production build:

```sh
cd frontend
npm install
npm run build
```

GitHub Actions runs the migration and backend test suite, plus the frontend TypeScript production build, on pushes and pull requests.

## Deployment

A Render Blueprint is provided in [render.yaml](render.yaml). Follow [DEPLOYMENT.md](DEPLOYMENT.md) to connect the repository, configure secrets, create the administrator, and verify the hosted application. The Blueprint uses Render's free PostgreSQL plan for demo purposes only; that database expires after 30 days and does not include backups. Use synthetic data only unless you upgrade and complete the required security/privacy review.

A deployment configuration is included; a live public instance is not claimed until it has been deployed and verified in a hosting account.

## Project structure

```text
StudentManagementSystem/
├── .github/workflows/ci.yml
├── backend/
│   ├── alembic/                 # versioned migrations
│   ├── app/                     # API, models, schemas, auth
│   ├── tests/
│   ├── alembic.ini
│   ├── Dockerfile
│   └── requirements.txt
├── docs/
│   ├── API.md
│   └── ARCHITECTURE.md
├── frontend/
│   └── src/                     # React application
├── DEPLOYMENT.md
├── LICENSE
├── render.yaml
├── .env.example
└── docker-compose.yml
```

## Roadmap

- [x] Authentication and role-based access
- [x] Student directory and course catalog
- [x] Course enrollment and status management
- [x] Attendance register
- [x] Assessment results and percentage calculation
- [x] Alembic migrations
- [x] Frontend screens for all academic modules
- [x] Automated backend and frontend CI
- [x] Render deployment blueprint and deployment guide
- [ ] Live hosting and production security review
- [ ] End-to-end browser tests
- [ ] Pagination, filtering, exports, and audit history
- [ ] Refresh-token/session revocation and rate limiting

## Security and limitations

This is an educational MVP, not an institution-approved production student information system. Passwords are hashed with Argon2, JWTs expire, and protected endpoints enforce server-side roles. The frontend holds access tokens in memory for the demo and requires a fresh sign-in after refresh.

Before storing real student data, complete a security review and add managed sessions or refresh-token revocation, rate limiting, audit logging, secure cookie or backend-for-frontend handling, backups, monitoring, privacy/retention policies, and institution approval. Never commit secrets, credentials, database dumps, or real student records.

## License

MIT — see [LICENSE](LICENSE).
