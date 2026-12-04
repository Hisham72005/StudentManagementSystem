# Deployment guide

This repository includes a Render Blueprint as a deployment starting point. A live deployment is not created automatically: connect the repository to your own Render account, review the plan and region, and supply the administrator credentials through Render's secret environment-variable interface.

## Important: free database is temporary

The Blueprint currently selects Render's free PostgreSQL plan to make a portfolio demo easier to try. Render documents that free Postgres databases have a 1 GB limit, no backups, and expire 30 days after creation. Free services are for evaluation and hobby use, not production student records.

- Use synthetic demo data only on the free database.
- Upgrade the database to an appropriate paid plan before keeping data long-term.
- Configure and verify backups and retention before any non-demo use.
- Do not store real student records without institutional authorization and a security/privacy review.

See [Render's free-instance limitations](https://render.com/docs/free).

## Render Blueprint

1. Push the repository to GitHub.
2. In Render, choose **New → Blueprint** and select this repository.
3. Review the services in `render.yaml`: a PostgreSQL database, FastAPI Docker service, and React static site.
4. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as secret values for the API service. Use a unique password of at least 12 characters.
5. Deploy the Blueprint and wait for the API health check and static-site build to pass.
6. Open the API service Shell and run:

   ```sh
   python -m app.create_admin
   ```

7. Sign in to the deployed frontend with the administrator credentials and create synthetic course/student records for the demo.

The Blueprint's frontend origin and API URL are configured for the service names in `render.yaml`. If you rename either service or use a custom domain, update `CORS_ORIGINS` on the API and `VITE_API_BASE_URL` on the static site to match.

## Required production checks

- Confirm the generated `SECRET_KEY` is present and never expose it to the frontend.
- Keep `ADMIN_PASSWORD` in Render's secret environment variables only; do not add it to Git.
- Use HTTPS for all public traffic.
- Restrict CORS to the exact frontend origin.
- Use a persistent database plan with verified backups and retention.
- Test registration, login, role boundaries, enrollment, attendance, and result access with separate student and staff accounts.
- Review privacy and retention requirements before storing real student information.
- Add rate limiting, managed sessions or token revocation, audit logging, monitoring, and an incident response process before production use.

## Existing database from the earlier MVP

If the database was created by the original pre-Alembic version, back it up and baseline the existing core schema once before the new migration runs:

```sh
alembic stamp 0001_initial
alembic upgrade head
```

Only do this if the existing `users`, `students`, and `courses` tables match the original MVP schema. Fresh databases should run `alembic upgrade head` without stamping.

## Docker deployment

The backend Docker image runs `alembic upgrade head` before starting Uvicorn. For other hosting providers, configure the service to use `backend/Dockerfile`, provide `DATABASE_URL`, `SECRET_KEY`, and `CORS_ORIGINS`, and expose port 8000. Build the frontend from `frontend/` with `npm install && npm run build`, then serve `frontend/dist` as a static site with `VITE_API_BASE_URL` pointing to the API.

The included `docker-compose.yml` remains a local development environment, not a hardened public deployment.
