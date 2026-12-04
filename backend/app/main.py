from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.dependencies import get_current_user, require_roles
from app.models import (
    AssessmentResult,
    AttendanceRecord,
    Course,
    Enrollment,
    Student,
    User,
)
from app.schemas import (
    AttendanceCreate,
    AttendanceRead,
    CourseCreate,
    CourseRead,
    EnrollmentCreate,
    EnrollmentRead,
    EnrollmentStatusUpdate,
    LoginRequest,
    ResultCreate,
    ResultRead,
    StudentCreate,
    StudentRead,
    StudentUpdate,
    TokenResponse,
    UserCreate,
    UserRead,
)
from app.security import create_access_token, hash_password, verify_password


settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Schema changes are applied explicitly with Alembic before the API starts.
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    description="Student records, course enrollment, attendance, and assessment API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


def _student_for_user(db: Session, user: User) -> Student | None:
    return db.scalar(select(Student).where(func.lower(Student.email) == user.email.lower()))


def _visible_enrollments(db: Session, user: User):
    query = select(Enrollment)
    if user.role not in {"admin", "instructor"}:
        student = _student_for_user(db, user)
        if student is None:
            return []
        query = query.where(Enrollment.student_id == student.id)
    return db.scalars(query.order_by(Enrollment.term.desc(), Enrollment.id.desc())).all()


def _visible_academic_records(db: Session, user: User, model):
    query = select(model)
    if user.role not in {"admin", "instructor"}:
        student = _student_for_user(db, user)
        if student is None:
            return []
        enrollment_ids = select(Enrollment.id).where(Enrollment.student_id == student.id)
        query = query.where(model.enrollment_id.in_(enrollment_ids))
    return db.scalars(query.order_by(model.id.desc())).all()


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "student-management-api"}


@app.post("/api/auth/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    email = str(payload.email).lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")

    user = User(
        email=email,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        role="student",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = str(payload.email).lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token, expires_in = create_access_token(str(user.id), user.role)
    return TokenResponse(access_token=token, expires_in=expires_in)


@app.get("/api/auth/me", response_model=UserRead)
def current_user_profile(user: User = Depends(get_current_user)):
    return user


@app.get("/api/students", response_model=list[StudentRead])
def list_students(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    return db.scalars(select(Student).order_by(Student.student_number)).all()


@app.post("/api/students", response_model=StudentRead, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    email = str(payload.email).lower()
    duplicate = db.scalar(
        select(Student).where(
            or_(Student.student_number == payload.student_number, Student.email == email)
        )
    )
    if duplicate:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Student number or email already exists")

    student = Student(**payload.model_dump(exclude={"email"}), email=email)
    db.add(student)
    db.commit()
    db.refresh(student)
    return student


@app.get("/api/students/{student_id}", response_model=StudentRead)
def get_student(
    student_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
    return student


@app.patch("/api/students/{student_id}", response_model=StudentRead)
def update_student(
    student_id: int,
    payload: StudentUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    if "email" in changes:
        changes["email"] = str(changes["email"]).lower()
    for field, value in changes.items():
        setattr(student, field, value)

    db.commit()
    db.refresh(student)
    return student


@app.delete("/api/students/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_student(
    student_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
    db.delete(student)
    db.commit()
    return None


@app.get("/api/courses", response_model=list[CourseRead])
def list_courses(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return db.scalars(select(Course).order_by(Course.course_code)).all()


@app.post("/api/courses", response_model=CourseRead, status_code=status.HTTP_201_CREATED)
def create_course(
    payload: CourseCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
):
    course_code = payload.course_code.strip().upper()
    existing = db.scalar(select(Course).where(Course.course_code == course_code))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Course code already exists")

    course = Course(**payload.model_dump(exclude={"course_code"}), course_code=course_code)
    db.add(course)
    db.commit()
    db.refresh(course)
    return course


@app.get("/api/enrollments", response_model=list[EnrollmentRead])
def list_enrollments(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return _visible_enrollments(db, user)


@app.post("/api/enrollments", response_model=EnrollmentRead, status_code=status.HTTP_201_CREATED)
def create_enrollment(
    payload: EnrollmentCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    student = db.get(Student, payload.student_id)
    course = db.get(Course, payload.course_id)
    if student is None or course is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student or course not found")

    existing = db.scalar(
        select(Enrollment).where(
            Enrollment.student_id == payload.student_id,
            Enrollment.course_id == payload.course_id,
            Enrollment.term == payload.term,
        )
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Student is already enrolled in this course for that term")

    enrollment = Enrollment(**payload.model_dump(), status="enrolled")
    db.add(enrollment)
    db.commit()
    db.refresh(enrollment)
    return enrollment


@app.patch("/api/enrollments/{enrollment_id}", response_model=EnrollmentRead)
def update_enrollment(
    enrollment_id: int,
    payload: EnrollmentStatusUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    enrollment = db.get(Enrollment, enrollment_id)
    if enrollment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found")
    enrollment.status = payload.status
    db.commit()
    db.refresh(enrollment)
    return enrollment


@app.get("/api/attendance", response_model=list[AttendanceRead])
def list_attendance(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return _visible_academic_records(db, user, AttendanceRecord)


@app.post("/api/attendance", response_model=AttendanceRead, status_code=status.HTTP_201_CREATED)
def create_attendance(
    payload: AttendanceCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    enrollment = db.get(Enrollment, payload.enrollment_id)
    if enrollment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found")
    existing = db.scalar(
        select(AttendanceRecord).where(
            AttendanceRecord.enrollment_id == payload.enrollment_id,
            AttendanceRecord.session_date == payload.session_date,
        )
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Attendance is already recorded for this date")
    record = AttendanceRecord(**payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@app.get("/api/results", response_model=list[ResultRead])
def list_results(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return _visible_academic_records(db, user, AssessmentResult)


@app.post("/api/results", response_model=ResultRead, status_code=status.HTTP_201_CREATED)
def create_result(
    payload: ResultCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin", "instructor")),
):
    enrollment = db.get(Enrollment, payload.enrollment_id)
    if enrollment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enrollment not found")
    existing = db.scalar(
        select(AssessmentResult).where(
            AssessmentResult.enrollment_id == payload.enrollment_id,
            AssessmentResult.assessment_name == payload.assessment_name,
        )
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This assessment result already exists")
    result = AssessmentResult(**payload.model_dump())
    db.add(result)
    db.commit()
    db.refresh(result)
    return result
