from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date
from enum import Enum


# ── Subjects ─────────────────────────────────────────────────────────────────

class SubjectCreate(BaseModel):
    name: str
    code: str

class SubjectOut(BaseModel):
    id: int
    name: str
    code: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Students ──────────────────────────────────────────────────────────────────

class StudentOut(BaseModel):
    id: int
    name: str
    roll_no: str
    subject_id: int
    sample_face_path: Optional[str]
    registered_at: datetime

    class Config:
        from_attributes = True


# ── Jobs ──────────────────────────────────────────────────────────────────────

class JobStatusEnum(str, Enum):
    pending = "pending"
    processing = "processing"
    done = "done"
    failed = "failed"

class JobTypeEnum(str, Enum):
    registration = "registration"
    attendance = "attendance"

class JobOut(BaseModel):
    id: str
    type: str
    status: str
    subject_id: Optional[int]
    progress: int
    progress_message: str
    result_path: Optional[str]
    error_message: Optional[str]
    created_at: datetime
    completed_at: Optional[datetime]

    class Config:
        from_attributes = True


# ── Clusters (registration result) ───────────────────────────────────────────

class ClusterFaceOut(BaseModel):
    cluster_id: int
    face_paths: List[str]     # URLs to face images
    face_count: int

class ClusterAssignment(BaseModel):
    cluster_id: int
    name: str
    roll_no: str

class AssignClustersRequest(BaseModel):
    job_id: str
    subject_id: int
    assignments: List[ClusterAssignment]


# ── Attendance ─────────────────────────────────────────────────────────────────

class AttendanceRecordOut(BaseModel):
    student_id: int
    name: str
    roll_no: str
    status: str
    similarity: Optional[float]

class AttendanceSessionOut(BaseModel):
    session_id: int
    subject_id: int
    date: date
    records: List[AttendanceRecordOut]

    class Config:
        from_attributes = True
