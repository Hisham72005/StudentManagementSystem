import os

from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import User
from app.security import hash_password


def main() -> None:
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    full_name = os.getenv("ADMIN_FULL_NAME", "System Administrator").strip()

    if not email or len(password) < 12:
        raise SystemExit("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in your environment.")

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == email))
        if existing:
            if existing.role != "admin":
                raise SystemExit("That email already belongs to a non-admin account; no role was changed.")
            print("Administrator account already exists; no changes made.")
            return

        admin = User(
            email=email,
            full_name=full_name or "System Administrator",
            password_hash=hash_password(password),
            role="admin",
        )
        db.add(admin)
        db.commit()
        print("Administrator account created. Keep its credentials private.")


if __name__ == "__main__":
    main()
