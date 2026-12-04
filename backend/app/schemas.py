from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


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
