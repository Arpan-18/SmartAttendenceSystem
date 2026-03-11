import { useState, useEffect } from "react";
import api from "../api";
import VideoUploader from "../components/VideoUploader";
import JobStatus from "../components/JobStatus";
import ClusterGrid from "../components/ClusterGrid";
import useJobPoller from "../hooks/useJobPoller";

const STEPS = ["Select Subject", "Upload Video", "Assign Names", "Done"];

export default function RegisterStudents() {
  const [step, setStep] = useState(0);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [clusters, setClusters] = useState(null);
  const [savedCount, setSavedCount] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [showNewSubject, setShowNewSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectCode, setNewSubjectCode] = useState("");

  const { job } = useJobPoller(step === 1 ? jobId : null);

  // Load subjects
  useEffect(() => {
    api.getSubjects().then(setSubjects).catch(() => {});
  }, []);

  // When job finishes, load clusters
  useEffect(() => {
    if (job?.status === "done" && clusters === null) {
      api.getClusters(job.id).then(data => {
        setClusters(data);
        setStep(2);
      }).catch(e => setError(e.message));
    }
  }, [job?.status]);

  const handleCreateSubject = async () => {
    if (!newSubjectName.trim() || !newSubjectCode.trim()) return;
    try {
      const s = await api.createSubject({ name: newSubjectName.trim(), code: newSubjectCode.trim() });
      setSubjects(prev => [...prev, s]);
      setSelectedSubjectId(s.id);
      setShowNewSubject(false);
      setNewSubjectName(""); setNewSubjectCode("");
    } catch (e) { setError(e.message); }
  };

  const handleUpload = async () => {
    if (!videoFile || !selectedSubjectId) return;
    setUploading(true);
    setError(null);
    try {
      const job = await api.uploadRegistrationVideo(videoFile, selectedSubjectId);
      setJobId(job.id);
      setStep(1);
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  };

  const selectedSubject = subjects.find(s => s.id === selectedSubjectId);

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 36 }}>
        <div style={{ fontSize: 10, letterSpacing: 6, color: "#4a4a7a", marginBottom: 8 }}>
          PIPELINE
        </div>
        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: "#e0e0ff" }}>
          Register Students
        </h1>
        <div style={{ color: "#4a4a7a", fontSize: 13, marginTop: 6 }}>
          Upload a class video → AI detects individual students → Assign names
        </div>
      </div>

      {/* Step Indicator */}
      <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 40 }}>
        {STEPS.map((s, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center" }}>
            <div style={{
              width: 28, height: 28, borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center",
              background: i < step ? "rgba(16,185,129,0.2)" : i === step ? "rgba(99,102,241,0.2)" : "transparent",
              border: `1px solid ${i < step ? "#10b981" : i === step ? "#6366f1" : "#1e1e3a"}`,
              color: i < step ? "#6ee7b7" : i === step ? "#a5b4fc" : "#2a2a4a",
              fontSize: 11, fontWeight: 700
            }}>
              {i < step ? "✓" : i + 1}
            </div>
            <span style={{
              marginLeft: 8, fontSize: 12,
              color: i === step ? "#c8c8e8" : "#4a4a7a",
              marginRight: i < STEPS.length - 1 ? 8 : 0
            }}>{s}</span>
            {i < STEPS.length - 1 && (
              <div style={{
                width: 40, height: 1, margin: "0 12px",
                background: i < step ? "#10b981" : "#1e1e3a"
              }} />
            )}
          </div>
        ))}
      </div>

      {error && (
        <div style={{
          padding: "12px 16px", marginBottom: 24,
          background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)",
          borderRadius: 8, color: "#fca5a5", fontSize: 13
        }}>{error}</div>
      )}

      {/* Step 0: Select Subject + Upload */}
      {step === 0 && (
        <div style={{ maxWidth: 640 }}>
          <div style={{ marginBottom: 28 }}>
            <label style={{ fontSize: 11, letterSpacing: 2, color: "#4a4a7a", display: "block", marginBottom: 12 }}>
              SELECT SUBJECT
            </label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {subjects.map(s => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSubjectId(s.id)}
                  style={{
                    padding: "8px 16px", borderRadius: 6, cursor: "pointer",
                    background: selectedSubjectId === s.id ? "rgba(99,102,241,0.2)" : "transparent",
                    border: `1px solid ${selectedSubjectId === s.id ? "rgba(99,102,241,0.5)" : "#1e1e3a"}`,
                    color: selectedSubjectId === s.id ? "#a5b4fc" : "#6666aa",
                    fontSize: 12, transition: "all 0.15s"
                  }}
                >
                  <span style={{ opacity: 0.5, marginRight: 6 }}>{s.code}</span>{s.name}
                </button>
              ))}
              <button
                onClick={() => setShowNewSubject(!showNewSubject)}
                style={{
                  padding: "8px 16px", borderRadius: 6, cursor: "pointer",
                  background: "transparent", border: "1px dashed #1e1e3a",
                  color: "#4a4a7a", fontSize: 12
                }}
              >
                + New Subject
              </button>
            </div>

            {showNewSubject && (
              <div style={{
                marginTop: 16, padding: 16, background: "#0d0d18",
                border: "1px solid #1e1e3a", borderRadius: 8,
                display: "flex", gap: 10, flexWrap: "wrap"
              }}>
                <input
                  placeholder="Subject Name" value={newSubjectName}
                  onChange={e => setNewSubjectName(e.target.value)}
                  style={{ ...inputSt, width: 200 }}
                />
                <input
                  placeholder="Code (e.g. EE201)" value={newSubjectCode}
                  onChange={e => setNewSubjectCode(e.target.value)}
                  style={{ ...inputSt, width: 140 }}
                />
                <button onClick={handleCreateSubject} style={btnSt("#6366f1")}>Create</button>
              </div>
            )}
          </div>

          <div style={{ marginBottom: 28 }}>
            <label style={{ fontSize: 11, letterSpacing: 2, color: "#4a4a7a", display: "block", marginBottom: 12 }}>
              UPLOAD CLASS VIDEO
            </label>
            <VideoUploader onFileSelected={setVideoFile} disabled={!selectedSubjectId} />
          </div>

          <button
            onClick={handleUpload}
            disabled={!videoFile || !selectedSubjectId || uploading}
            style={{
              ...btnSt("#6366f1"),
              padding: "14px 32px", fontSize: 13, width: "100%",
              opacity: (!videoFile || !selectedSubjectId) ? 0.4 : 1,
              cursor: (!videoFile || !selectedSubjectId) ? "not-allowed" : "pointer"
            }}
          >
            {uploading ? "Uploading..." : "⬆ Start Registration Pipeline"}
          </button>
        </div>
      )}

      {/* Step 1: Processing */}
      {step === 1 && (
        <div style={{ maxWidth: 540 }}>
          <div style={{ color: "#8888aa", fontSize: 13, marginBottom: 20 }}>
            Processing video for <span style={{ color: "#a5b4fc" }}>{selectedSubject?.name}</span>.
            This may take a few minutes depending on video length.
          </div>
          <JobStatus job={job} />
          {job?.status === "failed" && (
            <button onClick={() => { setStep(0); setJobId(null); }}
              style={{ ...btnSt("#ef4444"), marginTop: 16 }}>
              ← Try Again
            </button>
          )}
        </div>
      )}

      {/* Step 2: Assign Names */}
      {step === 2 && clusters && (
        <div>
          <div style={{ color: "#8888aa", fontSize: 13, marginBottom: 24 }}>
            AI found <strong style={{ color: "#e0e0ff" }}>{clusters.length}</strong> unique students in the video.
            Assign names and roll numbers to each cluster below.
          </div>
          <ClusterGrid
            clusters={clusters}
            jobId={jobId}
            subjectId={selectedSubjectId}
            onSaved={(count) => { setSavedCount(count); setStep(3); }}
          />
        </div>
      )}

      {/* Step 3: Done */}
      {step === 3 && (
        <div style={{ maxWidth: 480, textAlign: "center", padding: "40px 0" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>◉</div>
          <h2 style={{ color: "#10b981", marginBottom: 8 }}>Registration Complete!</h2>
          <p style={{ color: "#8888aa", fontSize: 14 }}>
            <strong style={{ color: "#e0e0ff" }}>{savedCount}</strong> students registered for{" "}
            <strong style={{ color: "#a5b4fc" }}>{selectedSubject?.name}</strong>.
          </p>
          <button
            onClick={() => {
              setStep(0); setJobId(null); setClusters(null);
              setSavedCount(0); setVideoFile(null);
            }}
            style={{ ...btnSt("#6366f1"), marginTop: 20, padding: "12px 28px" }}
          >
            Register Another Batch
          </button>
        </div>
      )}
    </div>
  );
}

const inputSt = {
  padding: "9px 12px", background: "#0a0a0f",
  border: "1px solid #1e1e3a", borderRadius: 6,
  color: "#c8c8e8", fontSize: 12, outline: "none",
  fontFamily: "'IBM Plex Mono', monospace"
};
const btnSt = (color) => ({
  padding: "10px 20px", borderRadius: 8, cursor: "pointer",
  background: `${color}20`, border: `1px solid ${color}55`,
  color, fontSize: 12, letterSpacing: 0.5, transition: "all 0.2s"
});
