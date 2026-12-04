# Student Management System

[![Build and test](https://github.com/Hisham72005/StudentManagementSystem/actions/workflows/ci.yml/badge.svg)](https://github.com/Hisham72005/StudentManagementSystem/actions/workflows/ci.yml)

A full-stack student records application built as a practical Computer Science & Engineering portfolio project.

**Status:** Initial MVP. Authentication, role checks, student records, course catalog, automated tests, and local Docker development are included. Attendance, grading workflows, and enrollment management are planned, not yet implemented.

## Stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Python, FastAPI, Pydantic
- **Database:** PostgreSQL, SQLAlchemy 2
- **Authentication:** Argon2 password hashing, short-lived signed JWT access tokens
- **Quality:** Pytest, TypeScript production build, GitHub Actions
- **Local environment:** Docker Compose

## Features in this MVP

- Register an account (new accounts receive the `student` role).
- Sign in and retrieve the current user's profile.
- Create, list, and update student records (admin/instructor); delete records (admin only).
- List courses (admin/instructor) and create courses (admin only).
- Validate request bodies and enforce role checks on the server.
- Store users, students, and courses in PostgreSQL.
- Run backend tests using SQLite in CI.
- Run the frontend and API locally with Docker Compose.

## Architecture

```text
Browser (React + TypeScript)
        |
        | JSON / Bearer access token
        v
FastAPI application
  ├── /api/auth       register, login, current user
  ├── /api/students   protected student records
  ├── /api/courses    protected course catalog
  └── /api/health     health check
        |
        v
SQLAlchemy 2
        |
        v
PostgreSQL
```

## Quick start with Docker

1. Copy the environment template:

   ```sh
   cp .env.example .env
   ```

2. Replace `SECRET_KEY` and `ADMIN_PASSWORD` in `.env` with strong unique values. Do not commit `.env`.

3. Start the services:

   ```sh
   docker compose up --build
   ```

4. Open:
   - Frontend: http://localhost:5173
   - API docs: http://localhost:8000/docs
   - Health check: http://localhost:8000/api/health

5. Create an administrator account from the backend container:

   ```sh
   docker compose exec backend python -m app.create_admin
   ```

   Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_FULL_NAME` in the local `.env` first. Use a unique strong password. The admin bootstrap command is not exposed as a public HTTP endpoint.

6. Sign in with the administrator credentials, then add student records.

## Run without Docker

### Backend

Requires Python 3.11+ and a running PostgreSQL database.

```sh
cd backend
python -m venv .venv
# Linux/macOS:
source .venv/bin/activate
# Windows PowerShell:
# .venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Set `DATABASE_URL` and `SECRET_KEY` in `backend/.env`. Create an administrator with:

```sh
python -m app.create_admin
```

### Frontend

```sh
cd frontend
npm install
npm run dev
```

The frontend calls the API at `http://localhost:8000` by default. Set `VITE_API_BASE_URL` if your API is hosted elsewhere.

## Authentication and authorization

- Passwords are hashed with Argon2; plaintext passwords are never stored.
- Login returns a signed JWT access token with an expiry.
- The frontend keeps the token in memory for this demo; refreshing the page requires signing in again.
- Public registration always assigns the `student` role. A client cannot request an administrator role.
- Student list/create/update routes require an authenticated `admin` or `instructor`; delete requires `admin`.
- Course listing requires `admin` or `instructor`; course creation requires `admin`.
- An administrator is created through the private command-line bootstrap process.

This is an educational MVP, not a production-ready university information system. Before production use, add database migrations, refresh-token/session revocation, rate limiting, audit logs, HTTPS, robust backup/restore, stricter operational monitoring, and institution-specific privacy/access policies. Consider an HttpOnly Secure cookie or a backend-for-frontend session design for browser deployments.

## Data model

- **User:** email, full name, Argon2 password hash, role.
- **Student:** student number, full name, email, department, semester, optional phone.
- **Course:** course code, title, credit value, department.

Student and course identifiers are unique. Email addresses are normalized to lowercase before storage.

## API overview

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/students` | Admin / instructor |
| POST | `/api/students` | Admin / instructor |
| GET | `/api/students/{id}` | Admin / instructor |
| PATCH | `/api/students/{id}` | Admin / instructor |
| DELETE | `/api/students/{id}` | Admin |
| GET | `/api/courses` | Admin / instructor |
| POST | `/api/courses` | Admin |

Interactive API documentation is available at `/docs` while the backend is running.

## Tests and checks

Backend tests:

```sh
cd backend
pip install -r requirements.txt
pytest
```

Frontend production build:

```sh
cd frontend
npm install
npm run build
```

GitHub Actions runs backend tests and the frontend production build on pushes and pull requests.

## Repository layout

```text
StudentManagementSystem/
├── .github/workflows/ci.yml
├── backend/
│   ├── app/
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   └── Dockerfile
├── .env.example
├── docker-compose.yml
└── README.md
```

## Roadmap

- [x] Initial FastAPI application and PostgreSQL data model
- [x] Registration, login, JWT verification, and role checks
- [x] Student record CRUD and course catalog endpoints
- [x] React sign-in/register and student-record interface
- [x] Backend tests and frontend CI build
- [ ] Database migrations with Alembic
- [ ] Course enrollment and attendance workflows
- [ ] Assessment and result management
- [ ] Pagination, filtering, audit trail, and export
- [ ] End-to-end browser tests and deployment guide

## License

MIT — see [LICENSE](LICENSE).
