"""
routers/attendance.py
Fetch attendance session results and download Excel reports.
"""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.database import get_db, Job, AttendanceSession, AttendanceRecord, Student
from backend.models.schemas import AttendanceSessionOut, AttendanceRecordOut

router = APIRouter(prefix="/attendance", tags=["Attendance"])


@router.get("/session/{job_id}", response_model=AttendanceSessionOut)
def get_attendance_by_job(job_id: str, db: Session = Depends(get_db)):
    """Get attendance results for a completed attendance job."""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(404, "Job not found")
    if job.status != "done":
        raise HTTPException(400, f"Job not complete (status: {job.status})")
    if job.type != "attendance":
        raise HTTPException(400, "Not an attendance job")

    session = db.query(AttendanceSession).filter(
        AttendanceSession.job_id == job_id
    ).first()
    if not session:
        raise HTTPException(404, "Attendance session not found")

    records = db.query(AttendanceRecord).filter(
        AttendanceRecord.session_id == session.id
    ).all()

    record_outs = []
    for r in records:
        student = db.query(Student).filter(Student.id == r.student_id).first()
        record_outs.append(AttendanceRecordOut(
            student_id=r.student_id,
            name=student.name if student else "Unknown",
            roll_no=student.roll_no if student else "—",
            status=r.status,
            similarity=r.similarity
        ))

    # Sort: present first, then by roll_no
    record_outs.sort(key=lambda x: (0 if x.status == "present" else 1, x.roll_no))

    return AttendanceSessionOut(
        session_id=session.id,
        subject_id=session.subject_id,
        date=session.date,
        records=record_outs
    )


@router.get("/download/{job_id}")
def download_attendance_report(job_id: str, db: Session = Depends(get_db)):
    """Download the Excel attendance report for a job."""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(404, "Job not found")
    if not job.result_path or job.status != "done":
        raise HTTPException(400, "Report not available yet")

    import os
    if not os.path.exists(job.result_path):
        raise HTTPException(404, "Report file missing from disk")

    return FileResponse(
        job.result_path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=f"attendance_{job_id[:8]}.xlsx"
    )


@router.get("/history/{subject_id}", response_model=list[AttendanceSessionOut])
def get_attendance_history(
    subject_id: int,
    limit: int = 10,
    db: Session = Depends(get_db)
):
    """Get past attendance sessions for a subject."""
    sessions = db.query(AttendanceSession).filter(
        AttendanceSession.subject_id == subject_id
    ).order_by(AttendanceSession.created_at.desc()).limit(limit).all()

    result = []
    for session in sessions:
        records = db.query(AttendanceRecord).filter(
            AttendanceRecord.session_id == session.id
        ).all()

        record_outs = []
        for r in records:
            student = db.query(Student).filter(Student.id == r.student_id).first()
            record_outs.append(AttendanceRecordOut(
                student_id=r.student_id,
                name=student.name if student else "Unknown",
                roll_no=student.roll_no if student else "—",
                status=r.status,
                similarity=r.similarity
            ))

        result.append(AttendanceSessionOut(
            session_id=session.id,
            subject_id=session.subject_id,
            date=session.date,
            records=record_outs
        ))
    return result
