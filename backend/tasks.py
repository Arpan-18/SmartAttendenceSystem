"""
tasks.py
Celery background tasks.
Speed improvements vs original:
  - Face detector reads video directly (no frame-to-disk step)
  - Frame resizing before YOLO
  - sample_rate=5 (skip 4 of 5 frames)
Everything else — filtering, embeddings, DBSCAN, matching — identical to original.
"""
import os
import json
import shutil
from datetime import datetime, date
from pathlib import Path
from celery import Celery

from backend.config import (
    REDIS_URL, UPLOADS_DIR, ATTENDANCE_REPORTS_DIR,
    YOLO_MODEL_PATH, FRAME_SAMPLE_RATE,
    MIN_FACE_SIZE, BLUR_THRESHOLD, YOLO_CONF, DEEPFACE_MODEL,
    DBSCAN_EPS_VALUES,
    SIMILARITY_THRESHOLD, DATABASE_URL
)
from backend.pipeline.face_detector import detect_and_crop_faces
from backend.pipeline.face_filter import filter_faces
from backend.pipeline.embedder import generate_embeddings
from backend.pipeline.clusterer import cluster_faces
from backend.pipeline.matcher import match_clusters_to_students

celery_app = Celery("smart_attendance", broker=REDIS_URL, backend=REDIS_URL)
celery_app.conf.task_serializer = "json"
celery_app.conf.result_serializer = "json"
celery_app.conf.accept_content = ["json"]
celery_app.conf.broker_connection_retry_on_startup = True


def _get_db():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
    )
    return sessionmaker(bind=engine)()


def _update_job(db, job_id, status=None, progress=None, message=None,
                result_path=None, error=None):
    from backend.database import Job
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        return
    if status:
        job.status = status
        if status in ("done", "failed"):
            job.completed_at = datetime.utcnow()
    if progress is not None:
        job.progress = progress
    if message:
        job.progress_message = message
    if result_path:
        job.result_path = result_path
    if error:
        job.error_message = error
    db.commit()


# ── REGISTRATION TASK ──────────────────────────────────────────────────────────

@celery_app.task(bind=True)
def run_registration_pipeline(self, job_id: str):
    db = _get_db()

    def update(pct, msg):
        _update_job(db, job_id, progress=pct, message=msg)

    try:
        from backend.database import Job, ClusterResult
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            return

        _update_job(db, job_id, status="processing", progress=0,
                    message="Starting pipeline...")

        job_dir = str(UPLOADS_DIR / job_id)
        faces_dir      = os.path.join(job_dir, "faces")
        filtered_dir   = os.path.join(job_dir, "faces_filtered")
        emb_path       = os.path.join(job_dir, "embeddings.json")
        os.makedirs(faces_dir,    exist_ok=True)
        os.makedirs(filtered_dir, exist_ok=True)

        # ── Step 1: Video → Face crops (direct, no frame saving) ─────────────
        def p1(pct, msg):
            update(int(pct * 0.30), f"[1/4] {msg}")

        update(1, "[1/4] Loading video and running YOLO face detection...")
        detect_and_crop_faces(
            frames_dir=None,
            output_dir=faces_dir,
            model_path=str(YOLO_MODEL_PATH),
            conf=YOLO_CONF,
            progress_callback=p1,
            video_path=job.video_path,
            sample_rate=FRAME_SAMPLE_RATE,
            resize_width=960,
        )

        # ── Step 2: Filter faces (multi-stage quality check) ─────────────────
        def p2(pct, msg):
            update(30 + int(pct * 0.10), f"[2/4] {msg}")
        filter_faces(
            faces_dir, filtered_dir,
            min_face_size=MIN_FACE_SIZE,
            blur_threshold=BLUR_THRESHOLD,
            progress_callback=p2
        )

        # ── Step 3: Generate embeddings (VGG-Face) ────────────────────────────
        def p3(pct, msg):
            update(40 + int(pct * 0.35), f"[3/4] {msg}")
        embeddings = generate_embeddings(filtered_dir, emb_path, DEEPFACE_MODEL, p3)

        if not embeddings:
            raise ValueError(
                "No embeddings generated. Check video quality or YOLO model path."
            )

        # ── Step 4: DBSCAN — dynamic per-class grid search ───────────────────
        def p4(pct, msg):
            update(75 + int(pct * 0.20), f"[4/4] {msg}")
        clusters = cluster_faces(
            embeddings,
            eps_values=DBSCAN_EPS_VALUES,
            min_samples_values=None,   # ← None = computed dynamically per class
            progress_callback=p4
        )

        # ── Save cluster results to DB ────────────────────────────────────────
        db.query(ClusterResult).filter(ClusterResult.job_id == job_id).delete()
        clusters_vis_dir = os.path.join(job_dir, "clusters_vis")

        for cid, data in clusters.items():
            cluster_img_dir = os.path.join(clusters_vis_dir, f"cluster_{cid}")
            os.makedirs(cluster_img_dir, exist_ok=True)

            face_web_paths = []
            for fname in data["files"][:6]:
                src = os.path.join(filtered_dir, fname)
                dst = os.path.join(cluster_img_dir, fname)
                if os.path.exists(src):
                    shutil.copy(src, dst)
                    face_web_paths.append(dst)

            db.add(ClusterResult(
                job_id=job_id,
                cluster_id=int(cid),
                embedding=json.dumps(data["centroid"]),
                face_paths=json.dumps(face_web_paths)
            ))

        db.commit()
        _update_job(db, job_id, status="done", progress=100,
                    message=f"Done! {len(clusters)} student clusters found. "
                            f"Please assign names.")

    except Exception as e:
        _update_job(db, job_id, status="failed", progress=0,
                    message="Pipeline failed.", error=str(e))
        raise
    finally:
        db.close()


# ── ATTENDANCE TASK ────────────────────────────────────────────────────────────

@celery_app.task(bind=True)
def run_attendance_pipeline(self, job_id: str):
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment

    db = _get_db()

    def update(pct, msg):
        _update_job(db, job_id, progress=pct, message=msg)

    try:
        from backend.database import Job, Student, AttendanceSession, AttendanceRecord

        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            return

        _update_job(db, job_id, status="processing", progress=0,
                    message="Starting pipeline...")

        job_dir      = str(UPLOADS_DIR / job_id)
        faces_dir    = os.path.join(job_dir, "faces")
        filtered_dir = os.path.join(job_dir, "faces_filtered")
        emb_path     = os.path.join(job_dir, "embeddings.json")
        os.makedirs(faces_dir,    exist_ok=True)
        os.makedirs(filtered_dir, exist_ok=True)

        # ── Step 1: Video → Face crops ────────────────────────────────────────
        def p1(pct, msg):
            update(int(pct * 0.30), f"[1/4] {msg}")

        update(1, "[1/4] Loading video and running YOLO face detection...")
        detect_and_crop_faces(
            frames_dir=None,
            output_dir=faces_dir,
            model_path=str(YOLO_MODEL_PATH),
            conf=YOLO_CONF,
            progress_callback=p1,
            video_path=job.video_path,
            sample_rate=FRAME_SAMPLE_RATE,
            resize_width=960,
        )

        # ── Step 2: Filter ────────────────────────────────────────────────────
        def p2(pct, msg):
            update(30 + int(pct * 0.10), f"[2/4] {msg}")
        filter_faces(
            faces_dir, filtered_dir,
            min_face_size=MIN_FACE_SIZE,
            blur_threshold=BLUR_THRESHOLD,
            progress_callback=p2
        )

        # ── Step 3: Embeddings ────────────────────────────────────────────────
        def p3(pct, msg):
            update(40 + int(pct * 0.35), f"[3/4] {msg}")
        embeddings = generate_embeddings(filtered_dir, emb_path, DEEPFACE_MODEL, p3)

        # ── Step 4: Cluster — dynamic per-class grid search ───────────────────
        def p4(pct, msg):
            update(75 + int(pct * 0.10), f"[4/4] Clustering... {msg}")
        clusters = cluster_faces(
            embeddings,
            eps_values=DBSCAN_EPS_VALUES,
            min_samples_values=None,   # ← computed dynamically per class
            progress_callback=p4
        )

        # ── Step 5: Match against registered students ─────────────────────────
        update(85, "Matching faces to registered students...")
        registered = db.query(Student).filter(
            Student.subject_id == job.subject_id
        ).all()
        registered_data = [
            {"student_id": s.id, "name": s.name, "roll_no": s.roll_no,
             "embedding": s.get_embedding()}
            for s in registered
        ]
        matches = match_clusters_to_students(
            clusters, registered_data, SIMILARITY_THRESHOLD
        )

        # ── Step 6: Save attendance to DB ─────────────────────────────────────
        update(90, "Saving attendance records...")
        session = AttendanceSession(
            job_id=job_id, subject_id=job.subject_id, date=date.today()
        )
        db.add(session)
        db.flush()

        for m in matches:
            db.add(AttendanceRecord(
                session_id=session.id,
                student_id=m["student_id"],
                status=m["status"],
                similarity=m["similarity"]
            ))
        db.commit()

        # ── Step 7: Excel report ──────────────────────────────────────────────
        update(95, "Generating Excel report...")
        report_path = str(ATTENDANCE_REPORTS_DIR / f"attendance_{job_id}.xlsx")
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Attendance"

        headers = ["Roll No.", "Name", "Status", "Similarity %"]
        hfill = PatternFill("solid", fgColor="1a1a2e")
        hfont = Font(color="FFFFFF", bold=True, size=12)
        for col, h in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=h)
            cell.fill = hfill
            cell.font = hfont
            cell.alignment = Alignment(horizontal="center")

        matches.sort(key=lambda x: (0 if x["status"] == "present" else 1, x["roll_no"]))
        pfill = PatternFill("solid", fgColor="d4edda")
        afill = PatternFill("solid", fgColor="f8d7da")

        for row, m in enumerate(matches, 2):
            sim_str = f"{m['similarity']*100:.1f}%" if m["similarity"] else "—"
            fill = pfill if m["status"] == "present" else afill
            for col, val in enumerate(
                [m["roll_no"], m["name"], m["status"].title(), sim_str], 1
            ):
                cell = ws.cell(row=row, column=col, value=val)
                cell.fill = fill
                cell.alignment = Alignment(horizontal="center")

        for col in ws.columns:
            ws.column_dimensions[col[0].column_letter].width = \
                max(len(str(c.value or "")) for c in col) + 4
        wb.save(report_path)

        present_count = sum(1 for m in matches if m["status"] == "present")
        _update_job(db, job_id, status="done", progress=100,
                    message=f"Done! Present: {present_count}/{len(matches)}",
                    result_path=report_path)

    except Exception as e:
        _update_job(db, job_id, status="failed", progress=0,
                    message="Pipeline failed.", error=str(e))
        raise
    finally:
        db.close()
