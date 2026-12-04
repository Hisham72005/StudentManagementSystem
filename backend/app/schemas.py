from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator, model_validator


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Full name cannot be blank")
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    role: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class StudentBase(BaseModel):
    student_number: str = Field(min_length=2, max_length=32)
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    department: str = Field(min_length=2, max_length=120)
    semester: int = Field(ge=1, le=20)
    phone: str | None = Field(default=None, max_length=32)


class StudentCreate(StudentBase):
    pass


class StudentUpdate(BaseModel):
    student_number: str | None = Field(default=None, min_length=2, max_length=32)
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    department: str | None = Field(default=None, min_length=2, max_length=120)
    semester: int | None = Field(default=None, ge=1, le=20)
    phone: str | None = Field(default=None, max_length=32)


class StudentRead(StudentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class CourseCreate(BaseModel):
    course_code: str = Field(min_length=2, max_length=32)
    title: str = Field(min_length=2, max_length=160)
    credits: int = Field(ge=1, le=6)
    department: str = Field(min_length=2, max_length=120)


class CourseRead(CourseCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int


class EnrollmentCreate(BaseModel):
    student_id: int = Field(gt=0)
    course_id: int = Field(gt=0)
    term: str = Field(min_length=2, max_length=40)


class EnrollmentStatusUpdate(BaseModel):
    status: Literal["enrolled", "completed", "dropped"]


class EnrollmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    student_id: int
    course_id: int
    term: str
    status: str


class AttendanceCreate(BaseModel):
    enrollment_id: int = Field(gt=0)
    session_date: date
    status: Literal["present", "absent", "late", "excused"]


class AttendanceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    enrollment_id: int
    session_date: date
    status: str


class ResultCreate(BaseModel):
    enrollment_id: int = Field(gt=0)
    assessment_name: str = Field(min_length=2, max_length=100)
    score: float = Field(ge=0, allow_inf_nan=False)
    max_score: float = Field(gt=0, allow_inf_nan=False)

    @model_validator(mode="after")
    def score_must_not_exceed_maximum(self):
        if self.score > self.max_score:
            raise ValueError("Score cannot exceed maximum score")
        return self


class ResultRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    enrollment_id: int
    assessment_name: str
    score: float
    max_score: float

    @computed_field
    @property
    def percentage(self) -> float:
        return round((self.score / self.max_score) * 100, 2)
