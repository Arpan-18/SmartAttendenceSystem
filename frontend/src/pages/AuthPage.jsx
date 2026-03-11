import { useState } from "react";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const { login } = useAuth();
  const [mode, setMode]       = useState("login");      // "login" | "signup"
  const [role, setRole]       = useState("teacher");    // "teacher" | "student"
  const [form, setForm]       = useState({ name: "", email: "", password: "", roll_no: "" });
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    setError(""); setLoading(true);
    try {
      let res;
      if (mode === "login") {
        res = await api.login(form.email, form.password);
      } else {
        if (!form.name.trim())  { setError("Name is required"); setLoading(false); return; }
        if (!form.email.trim()) { setError("Email is required"); setLoading(false); return; }
        if (form.password.length < 6) { setError("Password must be at least 6 characters"); setLoading(false); return; }
        if (role === "student" && !form.roll_no.trim()) { setError("Roll number is required for students"); setLoading(false); return; }
        res = await api.signup(form.name, form.email, form.password, role, role === "student" ? form.roll_no : null);
      }
      login(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh", background: "#0a0a0f", display: "flex",
      alignItems: "center", justifyContent: "center", fontFamily: "'IBM Plex Mono', monospace"
    }}>
      <div style={{
        width: 420, background: "#0f0f17", border: "1px solid #1e1e2e",
        borderRadius: 12, padding: 40
      }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>◈</div>
          <div style={{ color: "#6366f1", fontSize: 18, fontWeight: 700, letterSpacing: 2 }}>
            SMART ATTENDANCE
          </div>
          <div style={{ color: "#4a4a6a", fontSize: 11, marginTop: 4 }}>
            AI-Powered Classroom System
          </div>
        </div>

        {/* Mode tabs */}
        <div style={{ display: "flex", marginBottom: 28, background: "#0a0a0f", borderRadius: 8, padding: 4 }}>
          {["login", "signup"].map(m => (
            <button key={m} onClick={() => { setMode(m); setError(""); }}
              style={{
                flex: 1, padding: "8px 0", border: "none", borderRadius: 6, cursor: "pointer",
                background: mode === m ? "#6366f1" : "transparent",
                color: mode === m ? "#fff" : "#4a4a6a",
                fontFamily: "inherit", fontSize: 12, fontWeight: 600,
                textTransform: "uppercase", letterSpacing: 1
              }}>
              {m === "login" ? "Sign In" : "Sign Up"}
            </button>
          ))}
        </div>

        {/* Role selector (signup only) */}
        {mode === "signup" && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ color: "#4a4a6a", fontSize: 11, marginBottom: 8, letterSpacing: 1 }}>
              I AM A
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              {["teacher", "student"].map(r => (
                <button key={r} onClick={() => setRole(r)}
                  style={{
                    flex: 1, padding: "12px 0", border: `1px solid ${role === r ? "#6366f1" : "#1e1e2e"}`,
                    borderRadius: 8, cursor: "pointer",
                    background: role === r ? "rgba(99,102,241,0.12)" : "#0a0a0f",
                    color: role === r ? "#6366f1" : "#4a4a6a",
                    fontFamily: "inherit", fontSize: 13, fontWeight: 600
                  }}>
                  {r === "teacher" ? "👨‍🏫 Teacher" : "🎓 Student"}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Fields */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {mode === "signup" && (
            <Input label="Full Name" value={form.name} onChange={v => set("name", v)} placeholder="Your full name" />
          )}
          <Input label="Email" value={form.email} onChange={v => set("email", v)} placeholder="you@example.com" type="email" />
          <Input label="Password" value={form.password} onChange={v => set("password", v)} placeholder="••••••••" type="password" />
          {mode === "signup" && role === "student" && (
            <Input label="Roll Number" value={form.roll_no} onChange={v => set("roll_no", v)}
              placeholder="Same as registered by teacher" />
          )}
        </div>

        {/* Roll number hint for students */}
        {mode === "signup" && role === "student" && (
          <div style={{
            marginTop: 10, padding: "10px 14px", background: "rgba(99,102,241,0.08)",
            border: "1px solid rgba(99,102,241,0.2)", borderRadius: 6,
            color: "#6366f1", fontSize: 11, lineHeight: 1.6
          }}>
            ⚠ Enter the exact roll number your teacher used when registering you. 
            This is how the system links your account to your attendance records.
          </div>
        )}

        {error && (
          <div style={{
            marginTop: 14, padding: "10px 14px", background: "rgba(239,68,68,0.1)",
            border: "1px solid rgba(239,68,68,0.3)", borderRadius: 6,
            color: "#ef4444", fontSize: 12
          }}>
            {error}
          </div>
        )}

        <button onClick={handleSubmit} disabled={loading}
          style={{
            width: "100%", marginTop: 24, padding: "13px 0",
            background: loading ? "#2a2a3a" : "#6366f1", border: "none",
            borderRadius: 8, color: "#fff", fontFamily: "inherit",
            fontSize: 13, fontWeight: 700, letterSpacing: 1,
            cursor: loading ? "not-allowed" : "pointer",
            textTransform: "uppercase"
          }}>
          {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div>
      <div style={{ color: "#4a4a6a", fontSize: 11, marginBottom: 6, letterSpacing: 1 }}>{label}</div>
      <input
        type={type} value={value} placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        style={{
          width: "100%", padding: "10px 14px", background: "#0a0a0f",
          border: "1px solid #1e1e2e", borderRadius: 6, color: "#e2e2f0",
          fontFamily: "inherit", fontSize: 13, outline: "none", boxSizing: "border-box"
        }}
      />
    </div>
  );
}
