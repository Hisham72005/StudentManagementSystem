from app.database import SessionLocal
from app.models import User
from app.security import hash_password


def create_admin_token(client) -> str:
    with SessionLocal() as db:
        db.add(
            User(
                email="staff@example.com",
                full_name="Test Instructor",
                password_hash=hash_password("test-staff-password-123"),
                role="admin",
            )
        )
        db.commit()
    response = client.post(
        "/api/auth/login",
        json={"email": "staff@example.com", "password": "test-staff-password-123"},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


def test_staff_can_manage_enrollment_attendance_and_results(client):
    headers = {"Authorization": "Bearer " + create_admin_token(client)}

    student = client.post(
        "/api/students",
        headers=headers,
        json={
            "student_number": "DIU-2026-100",
            "full_name": "Portfolio Student",
            "email": "portfolio.student@example.com",
            "department": "Computer Science and Engineering",
            "semester": 7,
        },
    )
    assert student.status_code == 201

    course = client.post(
        "/api/courses",
        headers=headers,
        json={
            "course_code": "CSE-321",
            "title": "Software Engineering",
            "credits": 3,
            "department": "Computer Science and Engineering",
        },
    )
    assert course.status_code == 201

    enrollment_payload = {
        "student_id": student.json()["id"],
        "course_id": course.json()["id"],
        "term": "Spring 2026",
    }
    enrollment = client.post("/api/enrollments", headers=headers, json=enrollment_payload)
    assert enrollment.status_code == 201
    enrollment_id = enrollment.json()["id"]
    assert enrollment.json()["status"] == "enrolled"
    assert client.post("/api/enrollments", headers=headers, json=enrollment_payload).status_code == 409

    attendance_payload = {
        "enrollment_id": enrollment_id,
        "session_date": "2026-02-10",
        "status": "present",
    }
    attendance = client.post("/api/attendance", headers=headers, json=attendance_payload)
    assert attendance.status_code == 201
    assert attendance.json()["status"] == "present"
    assert client.post("/api/attendance", headers=headers, json=attendance_payload).status_code == 409

    result_payload = {
        "enrollment_id": enrollment_id,
        "assessment_name": "Midterm",
        "score": 42,
        "max_score": 50,
    }
    result = client.post("/api/results", headers=headers, json=result_payload)
    assert result.status_code == 201
    assert result.json()["percentage"] == 84.0
    assert client.post("/api/results", headers=headers, json=result_payload).status_code == 409

    updated = client.patch(
        "/api/enrollments/" + str(enrollment_id),
        headers=headers,
        json={"status": "completed"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "completed"

    invalid_result = client.post(
        "/api/results",
        headers=headers,
        json={
            "enrollment_id": enrollment_id,
            "assessment_name": "Invalid score",
            "score": 51,
            "max_score": 50,
        },
    )
    assert invalid_result.status_code == 422


def test_student_can_only_read_their_own_academic_records(client):
    headers = {"Authorization": "Bearer " + create_admin_token(client)}

    registered = client.post(
        "/api/auth/register",
        json={
            "full_name": "Student Account",
            "email": "student.owner@example.com",
            "password": "correct-horse-battery",
        },
    )
    assert registered.status_code == 201

    student = client.post(
        "/api/students",
        headers=headers,
        json={
            "student_number": "DIU-2026-101",
            "full_name": "Student Account",
            "email": "student.owner@example.com",
            "department": "Computer Science and Engineering",
            "semester": 5,
        },
    )
    course = client.post(
        "/api/courses",
        headers=headers,
        json={
            "course_code": "CSE-322",
            "title": "Database Systems",
            "credits": 3,
            "department": "Computer Science and Engineering",
        },
    )
    enrollment = client.post(
        "/api/enrollments",
        headers=headers,
        json={
            "student_id": student.json()["id"],
            "course_id": course.json()["id"],
            "term": "Fall 2026",
        },
    )
    enrollment_id = enrollment.json()["id"]

    client.post(
        "/api/attendance",
        headers=headers,
        json={
            "enrollment_id": enrollment_id,
            "session_date": "2026-09-01",
            "status": "late",
        },
    )
    client.post(
        "/api/results",
        headers=headers,
        json={
            "enrollment_id": enrollment_id,
            "assessment_name": "Quiz 1",
            "score": 8,
            "max_score": 10,
        },
    )

    login = client.post(
        "/api/auth/login",
        json={"email": "student.owner@example.com", "password": "correct-horse-battery"},
    )
    student_headers = {"Authorization": "Bearer " + login.json()["access_token"]}

    assert len(client.get("/api/enrollments", headers=student_headers).json()) == 1
    assert len(client.get("/api/attendance", headers=student_headers).json()) == 1
    assert len(client.get("/api/results", headers=student_headers).json()) == 1
    assert client.get("/api/courses", headers=student_headers).status_code == 200
    assert client.post(
        "/api/enrollments",
        headers=student_headers,
        json={
            "student_id": student.json()["id"],
            "course_id": course.json()["id"],
            "term": "Spring 2027",
        },
    ).status_code == 403
