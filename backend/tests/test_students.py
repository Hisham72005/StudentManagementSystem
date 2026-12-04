from app.database import SessionLocal
from app.models import User
from app.security import hash_password


def admin_token() -> str:
    with SessionLocal() as db:
        db.add(
            User(
                email="admin@example.com",
                full_name="Test Administrator",
                password_hash=hash_password("test-admin-password-123"),
                role="admin",
            )
        )
        db.commit()

    response = client_for_admin.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "test-admin-password-123"},
    )
    return response.json()["access_token"]


client_for_admin = None


def test_student_routes_require_authentication_and_staff_role(client):
    assert client.get("/api/students").status_code == 401

    registered = client.post(
        "/api/auth/register",
        json={
            "full_name": "Student User",
            "email": "user@example.com",
            "password": "correct-horse-battery",
        },
    )
    token_response = client.post(
        "/api/auth/login",
        json={"email": "user@example.com", "password": "correct-horse-battery"},
    )
    headers = {"Authorization": "Bearer " + token_response.json()["access_token"]}
    assert registered.status_code == 201
    assert client.get("/api/students", headers=headers).status_code == 403


def test_admin_can_create_list_and_delete_student(client, monkeypatch):
    global client_for_admin
    client_for_admin = client
    token = admin_token()
    headers = {"Authorization": "Bearer " + token}

    created = client.post(
        "/api/students",
        headers=headers,
        json={
            "student_number": "DIU-2026-001",
            "full_name": "Ayesha Rahman",
            "email": "ayesha@example.com",
            "department": "Computer Science and Engineering",
            "semester": 7,
            "phone": "01700000000",
        },
    )
    assert created.status_code == 201
    student_id = created.json()["id"]

    listed = client.get("/api/students", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    deleted = client.delete("/api/students/" + str(student_id), headers=headers)
    assert deleted.status_code == 204
    assert client.get("/api/students/" + str(student_id), headers=headers).status_code == 404
