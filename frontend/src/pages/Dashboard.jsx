import { useState, useEffect } from "react";
import api from "../api";

export default function Dashboard({ onNavigate }) {
  const [stats, setStats] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);

  useEffect(() => {
    api.getStats().then(setStats).catch(() => {});
    api.listJobs(null, 5).then(setRecentJobs).catch(() => {});
  }, []);

  const statCards = stats ? [
    { label: "Subjects", value: stats.total_subjects, icon: "◈", color: "#6366f1" },
    { label: "Students", value: stats.total_students, icon: "◫", color: "#06b6d4" },
    { label: "Sessions", value: stats.total_sessions, icon: "◉", color: "#10b981" },
    { label: "Last Session", value: stats.last_session_date || "—", icon: "◌", color: "#f59e0b", small: true }
  ] : [];

  return (
    <div>
      {/* Page Header */}
      <div style={{ marginBottom: 40 }}>
        <div style={{ fontSize: 10, letterSpacing: 6, color: "#4a4a7a", marginBottom: 8, textTransform: "uppercase" }}>
          Overview
        </div>
        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: "#e0e0ff", letterSpacing: -0.5 }}>
          Dashboard
        </h1>
        <div style={{ marginTop: 6, color: "#4a4a7a", fontSize: 13 }}>
          AI-powered attendance tracking system
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 40 }}>
        {statCards.map(card => (
          <div key={card.label} style={{
            padding: "24px 24px", background: "#0d0d18",
            border: `1px solid ${card.color}22`, borderRadius: 12,
            position: "relative", overflow: "hidden"
          }}>
            <div style={{
              position: "absolute", top: -8, right: -8,
              fontSize: 80, opacity: 0.03, color: card.color, lineHeight: 1
            }}>{card.icon}</div>
            <div style={{
              fontSize: card.small ? 22 : 36, fontWeight: 700,
              color: card.color, marginBottom: 6
            }}>
              {stats ? card.value : "—"}
            </div>
            <div style={{ fontSize: 10, letterSpacing: 3, color: "#4a4a7a", textTransform: "uppercase" }}>
              {card.label}
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div style={{ marginBottom: 40 }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: "#4a4a7a", marginBottom: 16 }}>
          QUICK ACTIONS
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {[
            {
              id: "register", icon: "◈", label: "Register New Students",
              desc: "Upload a class video to detect and register student faces",
              color: "#6366f1"
            },
            {
              id: "attendance", icon: "◉", label: "Mark Attendance",
              desc: "Upload today's class video and auto-mark attendance",
              color: "#06b6d4"
            }
          ].map(action => (
            <button
              key={action.id}
              onClick={() => onNavigate(action.id)}
              style={{
                padding: "24px 28px", background: "#0d0d18",
                border: `1px solid ${action.color}22`, borderRadius: 12,
                cursor: "pointer", textAlign: "left", transition: "all 0.2s"
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = `${action.color}55`;
                e.currentTarget.style.background = `${action.color}08`;
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = `${action.color}22`;
                e.currentTarget.style.background = "#0d0d18";
              }}
            >
              <div style={{ fontSize: 24, color: action.color, marginBottom: 12 }}>{action.icon}</div>
              <div style={{ fontSize: 16, color: "#e0e0ff", marginBottom: 6, fontWeight: 600 }}>
                {action.label}
              </div>
              <div style={{ fontSize: 12, color: "#4a4a7a", lineHeight: 1.6 }}>
                {action.desc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Jobs */}
      {recentJobs.length > 0 && (
        <div>
          <div style={{ fontSize: 10, letterSpacing: 4, color: "#4a4a7a", marginBottom: 16 }}>
            RECENT JOBS
          </div>
          <div style={{ border: "1px solid #1e1e3a", borderRadius: 10, overflow: "hidden" }}>
            {recentJobs.map((job, i) => {
              const statusColors = { done: "#10b981", failed: "#ef4444", processing: "#06b6d4", pending: "#6366f1" };
              const c = statusColors[job.status] || "#4a4a7a";
              return (
                <div key={job.id} style={{
                  display: "flex", alignItems: "center", gap: 16,
                  padding: "14px 20px",
                  borderBottom: i < recentJobs.length - 1 ? "1px solid #0f0f1e" : "none"
                }}>
                  <span style={{ color: c, fontSize: 16 }}>◎</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#c8c8e8", fontSize: 12 }}>
                      {job.type.charAt(0).toUpperCase() + job.type.slice(1)} Job
                    </div>
                    <div style={{ color: "#4a4a7a", fontSize: 10, marginTop: 2 }}>
                      {job.id.slice(0, 16)}…
                    </div>
                  </div>
                  <span style={{
                    padding: "3px 10px", borderRadius: 4, fontSize: 10,
                    background: `${c}15`, color: c, border: `1px solid ${c}30`,
                    letterSpacing: 1
                  }}>
                    {job.status.toUpperCase()}
                  </span>
                  <span style={{ color: "#2a2a4a", fontSize: 10, minWidth: 60, textAlign: "right" }}>
                    {new Date(job.created_at).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
