"""
migrate.py
Run this ONCE to add teacher_id column to subjects table.
Place in smart_attendance/ root and run: python migrate.py

Safe to run multiple times — checks if column already exists.
"""
import sqlite3
import os
from pathlib import Path

DB_PATH = Path(__file__).parent / "smart_attendance.db"

if not DB_PATH.exists():
    print("No database found — nothing to migrate. Fresh start will auto-create tables.")
    exit(0)

conn = sqlite3.connect(str(DB_PATH))
cur  = conn.cursor()

# Check if teacher_id already exists
cur.execute("PRAGMA table_info(subjects)")
cols = [row[1] for row in cur.fetchall()]

if "teacher_id" in cols:
    print("✅ teacher_id already exists — no migration needed.")
else:
    cur.execute("ALTER TABLE subjects ADD COLUMN teacher_id INTEGER REFERENCES users(id)")
    conn.commit()
    print("✅ Added teacher_id column to subjects table.")
    print("⚠  Existing subjects have teacher_id = NULL.")
    print("   Teachers will need to recreate their subjects.")

conn.close()