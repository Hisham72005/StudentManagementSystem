def test_register_login_and_current_user(client):
    registration = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Student",
            "email": "student@example.com",
            "password": "correct-horse-battery",
        },
    )
    assert registration.status_code == 201
    user = registration.json()
    assert user["email"] == "student@example.com"
    assert user["role"] == "student"
    assert "password" not in user
    assert "password_hash" not in user

    login = client.post(
        "/api/auth/login",
        json={"email": "STUDENT@example.com", "password": "correct-horse-battery"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    assert login.json()["token_type"] == "bearer"

    profile = client.get("/api/auth/me", headers={"Authorization": "Bearer " + token})
    assert profile.status_code == 200
    assert profile.json()["full_name"] == "Test Student"


def test_registration_never_accepts_admin_role(client):
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Attacker",
            "email": "attacker@example.com",
            "password": "correct-horse-battery",
            "role": "admin",
        },
    )
    assert response.status_code == 201
    assert response.json()["role"] == "student"


def test_duplicate_email_is_rejected(client):
    payload = {
        "full_name": "Test Student",
        "email": "student@example.com",
        "password": "correct-horse-battery",
    }
    assert client.post("/api/auth/register", json=payload).status_code == 201
    assert client.post("/api/auth/register", json=payload).status_code == 409


def test_invalid_credentials_and_missing_token_are_rejected(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Student",
            "email": "student@example.com",
            "password": "correct-horse-battery",
        },
    )
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "student@example.com", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401
    assert client.get("/api/auth/me").status_code == 401
