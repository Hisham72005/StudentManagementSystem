# Security notes

This repository is an educational MVP. Do not use it to store real student records or personal information without a security review and institution approval.

## Implemented controls

- Passwords are hashed using Argon2 via pwdlib.
- Public registration always creates a student-role account.
- Administrator creation is a private command-line operation, not a public API route.
- JWT access tokens are signed with HS256 and have an expiry.
- Protected endpoints validate the token and load the user from the database.
- Student and course write operations use server-side role dependencies.
- Secrets are configured through environment variables and excluded from Git.
- The browser demo keeps the bearer token in memory rather than localStorage.

## Known gaps before production

- Add rate limiting and abuse monitoring to registration and login.
- Add token revocation or server-managed sessions and refresh-token rotation.
- Consider an HttpOnly, Secure, SameSite cookie or backend-for-frontend session architecture for browser clients.
- Add CSRF protections if cookie-based authentication is introduced.
- Use Alembic migrations instead of startup create_all.
- Add audit logs, backup/restore, monitoring, and incident response.
- Enforce HTTPS and strict production CORS origins.
- Add privacy, retention, and access policies for student data.
- Review authorization rules for every new endpoint and add negative tests.
- Move secrets to a managed secret store in deployment.

Never commit real passwords, tokens, database dumps, or student information.
