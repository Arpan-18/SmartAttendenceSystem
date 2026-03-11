import api from "../api";

export default function AttendanceTable({ session, jobId }) {
  if (!session) return null;

  const records = session.records || [];
  const presentCount = records.filter(r => r.status === "present").length;
  const absentCount = records.filter(r => r.status === "absent").length;

  return (
    <div>
      {/* Stats Row */}
      <div style={{ display: "flex", gap: 16, marginBottom: 24 }}>
        {[
          { label: "Total", value: records.length, color: "#6366f1" },
          { label: "Present", value: presentCount, color: "#10b981" },
          { label: "Absent", value: absentCount, color: "#ef4444" },
          { label: "Rate", value: records.length ? `${Math.round(presentCount / records.length * 100)}%` : "—", color: "#f59e0b" }
        ].map(stat => (
          <div key={stat.label} style={{
            flex: 1, padding: "16px 20px",
            background: "#0d0d18", border: `1px solid ${stat.color}22`,
            borderRadius: 10, textAlign: "center"
          }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: 10, color: "#4a4a7a", letterSpacing: 2, marginTop: 4 }}>
              {stat.label.toUpperCase()}
            </div>
          </div>
        ))}
      </div>

      {/* Download Button */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 16 }}>
        <a
          href={api.downloadReport(jobId)}
          download
          style={{
            padding: "10px 20px", borderRadius: 8, textDecoration: "none",
            background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.3)",
            color: "#a5b4fc", fontSize: 12, letterSpacing: 1
          }}
        >
          ⬇ Download Excel
        </a>
      </div>

      {/* Table */}
      <div style={{ border: "1px solid #1e1e3a", borderRadius: 10, overflow: "hidden" }}>
        {/* Header */}
        <div style={{
          display: "grid", gridTemplateColumns: "1fr 2fr 120px 120px",
          padding: "12px 20px", background: "#0a0a0f",
          borderBottom: "1px solid #1e1e3a"
        }}>
          {["Roll No.", "Name", "Status", "Similarity"].map(h => (
            <div key={h} style={{ color: "#4a4a7a", fontSize: 10, letterSpacing: 2 }}>
              {h.toUpperCase()}
            </div>
          ))}
        </div>

        {/* Rows */}
        {records.map((r, i) => {
          const isPresent = r.status === "present";
          return (
            <div
              key={r.student_id}
              style={{
                display: "grid", gridTemplateColumns: "1fr 2fr 120px 120px",
                padding: "14px 20px",
                borderBottom: i < records.length - 1 ? "1px solid #0f0f1e" : "none",
                background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)",
                transition: "background 0.15s"
              }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(99,102,241,0.05)"}
              onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)"}
            >
              <div style={{ color: "#6888aa", fontSize: 12, fontFamily: "monospace" }}>
                {r.roll_no}
              </div>
              <div style={{ color: "#c8c8e8", fontSize: 13 }}>{r.name}</div>
              <div>
                <span style={{
                  padding: "3px 10px", borderRadius: 4, fontSize: 10, letterSpacing: 1,
                  fontWeight: 600,
                  background: isPresent ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                  color: isPresent ? "#6ee7b7" : "#fca5a5",
                  border: `1px solid ${isPresent ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)"}`
                }}>
                  {r.status.toUpperCase()}
                </span>
              </div>
              <div style={{
                color: r.similarity ? "#f59e0b" : "#2a2a4a",
                fontSize: 12, fontFamily: "monospace"
              }}>
                {r.similarity ? `${(r.similarity * 100).toFixed(1)}%` : "—"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
