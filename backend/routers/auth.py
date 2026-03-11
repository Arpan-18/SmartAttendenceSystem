"""
routers/auth.py
Sign up, sign in, sign out, and current-user endpoints.

Two roles:
  teacher — full access to registration and attendance features
  student — can only view their own registration status and attendance records
"""
import os
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr
from typing import Optional

from backend.database import get_db, User, Student, AttendanceRecord, AttendanceSession

router = APIRouter(prefix="/auth", tags=["Auth"])

# ── JWT config ────────────────────────────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "smart-attendance-secret-change-in-prod-2024")
ALGORITHM  = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24   # 24 hours

pwd_context   = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ── Schemas ───────────────────────────────────────────────────────────────────
class SignupRequest(BaseModel):
    name:     str
    email:    str
    password: str
    role:     str          # "teacher" or "student"
    roll_no:  Optional[str] = None   # required if role == "student"

class TokenResponse(BaseModel):
    access_token: str
    token_type:   str = "bearer"
    role:         str
    name:         str
    user_id:      int

class UserOut(BaseModel):
    id:      int
    name:    str
    email:   str
    role:    str
    roll_no: Optional[str]


# ── Helpers ───────────────────────────────────────────────────────────────────
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_token(user_id: int, role: str) -> str:
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": str(user_id), "role": role, "exp": expire},
        SECRET_KEY, algorithm=ALGORITHM
    )

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise credentials_exception
    return user

def require_teacher(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "teacher":
        raise HTTPException(status_code=403, detail="Teacher access required")
    return current_user


# ── Routes ────────────────────────────────────────────────────────────────────
@router.post("/signup", response_model=TokenResponse, status_code=201)
def signup(body: SignupRequest, db: Session = Depends(get_db)):
    if body.role not in ("teacher", "student"):
        raise HTTPException(400, "role must be 'teacher' or 'student'")
    if body.role == "student" and not body.roll_no:
        raise HTTPException(400, "roll_no is required for student accounts")
    if db.query(User).filter(User.email == body.email).first():
        raise HTTPException(400, "Email already registered")

    user = User(
        name          = body.name.strip(),
        email         = body.email.lower().strip(),
        role          = body.role,
        roll_no       = body.roll_no.strip() if body.roll_no else None,
        password_hash = hash_password(body.password)
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return TokenResponse(
        access_token = create_token(user.id, user.role),
        role         = user.role,
        name         = user.name,
        user_id      = user.id
    )


@router.post("/login", response_model=TokenResponse)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form.username.lower()).first()
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password")

    return TokenResponse(
        access_token = create_token(user.id, user.role),
        role         = user.role,
        name         = user.name,
        user_id      = user.id
    )


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return UserOut(
        id      = current_user.id,
        name    = current_user.name,
        email   = current_user.email,
        role    = current_user.role,
        roll_no = current_user.roll_no
    )


@router.get("/student/status")
def student_status(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Student-only endpoint.
    Returns all subjects the student is registered in, and their attendance summary.
    Matches by roll_no (case-insensitive) across all subjects.
    """
    if current_user.role != "student":
        raise HTTPException(403, "Student access only")
    if not current_user.roll_no:
        raise HTTPException(400, "No roll number on this account")

    # Find all Student records matching this roll_no
    registrations = db.query(Student).filter(
        Student.roll_no.ilike(current_user.roll_no)
    ).all()

    result = []
    for reg in registrations:
        # Attendance records for this student
        records = db.query(AttendanceRecord).filter(
            AttendanceRecord.student_id == reg.id
        ).all()

        total   = len(records)
        present = sum(1 for r in records if r.status == "present")

        # Get subject name
        subject_name = reg.subject.name if reg.subject else "Unknown"
        subject_code = reg.subject.code if reg.subject else ""

        result.append({
            "subject_name":    subject_name,
            "subject_code":    subject_code,
            "registered":      True,
            "registered_at":   reg.registered_at.isoformat() if reg.registered_at else None,
            "total_sessions":  total,
            "present":         present,
            "absent":          total - present,
            "attendance_pct":  round(present / total * 100, 1) if total > 0 else None,
        })

    return {
        "student_name": current_user.name,
        "roll_no":      current_user.roll_no,
        "registrations": result,
        "is_registered_anywhere": len(result) > 0
    }
