import { useState, useEffect } from "react";
import api from "../api";

export default function StudentsPage() {
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    api.getSubjects().then(data => {
      setSubjects(data);
      if (data.length > 0) setSelectedSubjectId(data[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedSubjectId) return;
    setLoading(true);
    api.getStudents(selectedSubjectId)
      .then(setStudents)
      .catch(() => setStudents([]))
      .finally(() => setLoading(false));
  }, [selectedSubjectId]);

  const handleDelete = async (id) => {
    if (!confirm("Remove this student from the registry?")) return;
    setDeleting(id);
    try {
      await api.deleteStudent(id);
      setStudents(prev => prev.filter(s => s.id !== id));
    } catch (e) {
      alert(e.message);
    } finally {
      setDeleting(null);
    }
  };

  const selectedSubject = subjects.find(s => s.id === selectedSubjectId);

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 36 }}>
        <div style={{ fontSize: 10, letterSpacing: 6, color: "#4a4a7a", marginBottom: 8 }}>
          MANAGEMENT
        </div>
        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: "#e0e0ff" }}>
          Student Registry
        </h1>
        <div style={{ color: "#4a4a7a", fontSize: 13, marginTop: 6 }}>
          View and manage registered students per subject
        </div>
      </div>

      {/* Subject Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 28, flexWrap: "wrap" }}>
        {subjects.map(s => (
          <button
            key={s.id}
            onClick={() => setSelectedSubjectId(s.id)}
            style={{
              padding: "8px 18px", borderRadius: 6, cursor: "pointer",
              background: selectedSubjectId === s.id ? "rgba(99,102,241,0.2)" : "transparent",
              border: `1px solid ${selectedSubjectId === s.id ? "rgba(99,102,241,0.5)" : "#1e1e3a"}`,
              color: selectedSubjectId === s.id ? "#a5b4fc" : "#4a4a7a",
              fontSize: 12, transition: "all 0.15s"
            }}
          >
            {s.name}
            <span style={{
              marginLeft: 8, fontSize: 10, opacity: 0.5
            }}>{s.code}</span>
          </button>
        ))}
      </div>

      {/* Student Count */}
      {selectedSubject && (
        <div style={{
          display: "flex", alignItems: "center", gap: 12,
          marginBottom: 20, padding: "12px 16px",
          background: "#0d0d18", border: "1px solid #1e1e3a",
          borderRadius: 8
        }}>
          <span style={{ color: "#a5b4fc", fontSize: 22, fontWeight: 700 }}>
            {students.length}
          </span>
          <div>
            <div style={{ color: "#c8c8e8", fontSize: 13 }}>
              students registered
            </div>
            <div style={{ color: "#4a4a7a", fontSize: 11 }}>
              {selectedSubject.name} · {selectedSubject.code}
            </div>
          </div>
        </div>
      )}

      {/* Students Grid */}
      {loading ? (
        <div style={{ color: "#4a4a7a", fontSize: 13, padding: 20 }}>Loading...</div>
      ) : students.length === 0 ? (
        <div style={{
          padding: "40px 20px", textAlign: "center",
          border: "1px dashed #1e1e3a", borderRadius: 12
        }}>
          <div style={{ fontSize: 32, marginBottom: 12, opacity: 0.2 }}>◫</div>
          <div style={{ color: "#4a4a7a", fontSize: 13 }}>
            No students registered for this subject.
          </div>
          <div style={{ color: "#2a2a4a", fontSize: 12, marginTop: 8 }}>
            Go to Register Students to add them.
          </div>
        </div>
      ) : (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: 16
        }}>
          {students.map(student => (
            <div key={student.id} style={{
              background: "#0d0d18", border: "1px solid #1e1e3a",
              borderRadius: 12, overflow: "hidden",
              transition: "border-color 0.2s"
            }}
              onMouseEnter={e => e.currentTarget.style.borderColor = "#2a2a5a"}
              onMouseLeave={e => e.currentTarget.style.borderColor = "#1e1e3a"}
            >
              {/* Face Image */}
              <div style={{
                height: 140, background: "#0a0a0f",
                display: "flex", alignItems: "center", justifyContent: "center",
                overflow: "hidden"
              }}>
                {student.sample_face_path ? (
                  <img
                    src={api.studentFaceUrl(student.id)}
                    alt={student.name}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    onError={e => {
                      e.target.style.display = "none";
                      e.target.nextSibling.style.display = "flex";
                    }}
                  />
                ) : null}
                <div style={{
                  display: student.sample_face_path ? "none" : "flex",
                  alignItems: "center", justifyContent: "center",
                  fontSize: 36, color: "#2a2a4a"
                }}>◫</div>
              </div>

              {/* Info */}
              <div style={{ padding: "14px 16px" }}>
                <div style={{ color: "#e0e0ff", fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                  {student.name}
                </div>
                <div style={{ color: "#6888aa", fontSize: 11, fontFamily: "monospace" }}>
                  {student.roll_no}
                </div>
                <div style={{ color: "#2a2a4a", fontSize: 10, marginTop: 8 }}>
                  Registered {new Date(student.registered_at).toLocaleDateString()}
                </div>
              </div>

              {/* Delete */}
              <div style={{ padding: "0 16px 14px" }}>
                <button
                  onClick={() => handleDelete(student.id)}
                  disabled={deleting === student.id}
                  style={{
                    padding: "6px 14px", borderRadius: 5, cursor: "pointer",
                    background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)",
                    color: "#fca5a5", fontSize: 11, transition: "all 0.15s"
                  }}
                >
                  {deleting === student.id ? "Removing..." : "Remove"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
