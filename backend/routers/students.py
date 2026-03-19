"""
routers/students.py
CRUD for subjects and registered students.
"""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import os

from backend.database import get_db, Subject, Student
from backend.models.schemas import SubjectCreate, SubjectOut, StudentOut

router = APIRouter(tags=["Students & Subjects"])


# ── Subjects ──────────────────────────────────────────────────────────────────

@router.post("/subjects", response_model=SubjectOut)
def create_subject(body: SubjectCreate, db: Session = Depends(get_db)):
    existing = db.query(Subject).filter(Subject.code == body.code).first()
    if existing:
        raise HTTPException(400, f"Subject with code '{body.code}' already exists")
    subject = Subject(name=body.name, code=body.code)
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject


@router.get("/subjects", response_model=list[SubjectOut])
def list_subjects(db: Session = Depends(get_db)):
    return db.query(Subject).order_by(Subject.name).all()


@router.get("/subjects/{subject_id}", response_model=SubjectOut)
def get_subject(subject_id: int, db: Session = Depends(get_db)):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(404, "Subject not found")
    return subject


@router.delete("/subjects/{subject_id}")
def delete_subject(subject_id: int, db: Session = Depends(get_db)):
    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(404, "Subject not found")
    db.delete(subject)
    db.commit()
    return {"message": "Subject deleted"}


# ── Students ──────────────────────────────────────────────────────────────────

@router.get("/students", response_model=list[StudentOut])
def list_students(subject_id: int = None, db: Session = Depends(get_db)):
    q = db.query(Student)
    if subject_id:
        q = q.filter(Student.subject_id == subject_id)
    return q.order_by(Student.roll_no).all()


@router.get("/students/{student_id}", response_model=StudentOut)
def get_student(student_id: int, db: Session = Depends(get_db)):
    s = db.query(Student).filter(Student.id == student_id).first()
    if not s:
        raise HTTPException(404, "Student not found")
    return s


@router.delete("/students/{student_id}")
def delete_student(student_id: int, db: Session = Depends(get_db)):
    s = db.query(Student).filter(Student.id == student_id).first()
    if not s:
        raise HTTPException(404, "Student not found")
    db.delete(s)
    db.commit()
    return {"message": "Student deleted"}


@router.get("/students/{student_id}/face")
def get_student_face(student_id: int, db: Session = Depends(get_db)):
    """Serve the sample face image for a student."""
    s = db.query(Student).filter(Student.id == student_id).first()
    if not s or not s.sample_face_path:
        raise HTTPException(404, "Face image not found")
    if not os.path.exists(s.sample_face_path):
        raise HTTPException(404, "Face image file missing")
    return FileResponse(s.sample_face_path, media_type="image/jpeg")


@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    """Dashboard stats."""
    from backend.database import AttendanceSession
    from sqlalchemy import func

    total_subjects = db.query(Subject).count()
    total_students = db.query(Student).count()
    total_sessions = db.query(AttendanceSession).count()
    last_session = db.query(AttendanceSession).order_by(
        AttendanceSession.created_at.desc()
    ).first()

    return {
        "total_subjects": total_subjects,
        "total_students": total_students,
        "total_sessions": total_sessions,
        "last_session_date": last_session.date.isoformat() if last_session else None
    }


@router.put("/students/{student_id}", response_model=StudentOut)
def update_student(student_id: int, body: dict, db: Session = Depends(get_db)):
    """Update student name and/or roll_no."""
    s = db.query(Student).filter(Student.id == student_id).first()
    if not s:
        raise HTTPException(404, "Student not found")
    if "name" in body and body["name"].strip():
        s.name = body["name"].strip()
    if "roll_no" in body and body["roll_no"].strip():
        s.roll_no = body["roll_no"].strip()
    db.commit()
    db.refresh(s)
    return s
