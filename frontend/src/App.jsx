import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthPage from "./pages/AuthPage";
import StudentDashboard from "./pages/StudentDashboard";
import Dashboard from "./pages/Dashboard";
import RegisterStudents from "./pages/RegisterStudents";
import MarkAttendance from "./pages/MarkAttendance";
import StudentsPage from "./pages/StudentsPage";

const NAV_ITEMS = [
  { id: "dashboard",  label: "Dashboard",        icon: "⬡" },
  { id: "register",   label: "Register Students", icon: "◈" },
  { id: "attendance", label: "Mark Attendance",   icon: "◉" },
  { id: "students",   label: "Student Registry",  icon: "◫" },
];

function TeacherApp() {
  const { user, logout } = useAuth();
  const [page, setPage] = useState("dashboard");

  const renderPage = () => {
    switch (page) {
      case "dashboard":  return <Dashboard onNavigate={setPage} />;
      case "register":   return <RegisterStudents />;
      case "attendance": return <MarkAttendance />;
      case "students":   return <StudentsPage />;
      default:           return <Dashboard onNavigate={setPage} />;
    }
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0a0a0f", fontFamily: "'IBM Plex Mono', monospace" }}>
      {/* Sidebar */}
      <nav style={{
        width: 240, minHeight: "100vh", background: "#0d0d18",
        borderRight: "1px solid #1e1e3a", display: "flex",
        flexDirection: "column", padding: "32px 0", position: "fixed",
        top: 0, left: 0, zIndex: 100
      }}>
        {/* Logo */}
        <div style={{ padding: "0 28px 40px" }}>
          <div style={{ fontSize: 11, letterSpacing: 6, color: "#4a4a7a", marginBottom: 8 }}>SYSTEM</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: "#e0e0ff", letterSpacing: 1, lineHeight: 1.2 }}>
            Smart<br/>Attend
          </div>
          <div style={{ marginTop: 8, height: 2, width: 40, background: "linear-gradient(90deg, #6366f1, #06b6d4)" }} />
          <div style={{
            marginTop: 14, display: "inline-flex", alignItems: "center", gap: 6,
            background: "rgba(99,102,241,0.12)", border: "1px solid rgba(99,102,241,0.3)",
            borderRadius: 4, padding: "3px 8px", fontSize: 10, color: "#6366f1", letterSpacing: 1
          }}>
            👨‍🏫 {user?.name}
          </div>
        </div>

        {/* Nav */}
        <div style={{ flex: 1, padding: "0 16px" }}>
          {NAV_ITEMS.map(item => {
            const active = page === item.id;
            return (
              <button key={item.id} onClick={() => setPage(item.id)} style={{
                display: "flex", alignItems: "center", gap: 12,
                width: "100%", padding: "12px 16px", marginBottom: 4,
                background: active ? "rgba(99,102,241,0.15)" : "transparent",
                border: active ? "1px solid rgba(99,102,241,0.3)" : "1px solid transparent",
                borderRadius: 8, cursor: "pointer", textAlign: "left",
                color: active ? "#a5b4fc" : "#4a4a7a",
                fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, fontWeight: active ? 600 : 400,
                transition: "all 0.15s"
              }}>
                <span style={{ fontSize: 16 }}>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Sign out */}
        <div style={{ padding: "0 16px" }}>
          <button onClick={logout} style={{
            display: "flex", alignItems: "center", gap: 10,
            width: "100%", padding: "11px 16px",
            background: "transparent", border: "1px solid #1e1e2e",
            borderRadius: 8, cursor: "pointer", color: "#4a4a6a",
            fontFamily: "inherit", fontSize: 12
          }}>
            ⇥ Sign Out
          </button>
        </div>
      </nav>

      {/* Main */}
      <main style={{ marginLeft: 240, flex: 1, padding: 32 }}>
        {renderPage()}
      </main>
    </div>
  );
}

function AppRouter() {
  const { user } = useAuth();

  if (!user) return <AuthPage />;
  if (user.role === "student") return <StudentDashboard />;
  return <TeacherApp />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
