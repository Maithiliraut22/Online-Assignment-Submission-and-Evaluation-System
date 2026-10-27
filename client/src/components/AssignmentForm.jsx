import { useState } from "react";
import PdfUploader from "./PdfUploader.jsx";
import { toLocalInput, REMINDER_OPTIONS } from "./ui.jsx";

export default function AssignmentForm({ initial, onSave, onCancel, saving }) {
  const editing = !!initial?._id;
  const [f, setF] = useState({
    title:             initial?.title || "",
    subject:           initial?.subject || "",
    classGroup:        initial?.classGroup || "",
    description:       initial?.description || "",
    maxMarks:          initial?.maxMarks ?? 100,
    dueDate:           toLocalInput(initial?.dueDate),
    allowLateSubmission: initial?.allowLateSubmission || false,
    autoEvaluate:      initial?.evaluation?.autoEvaluate ?? true,
    modelAnswer:       initial?.evaluation?.modelAnswer || "",
    keywords:          (initial?.evaluation?.keywords || []).join(", "),
    notifyStudents:    false,
    reminderEnabled:   initial ? initial.reminder.enabled : true,
    reminderOffset:    initial?.reminder?.offsetMinutes || 1440,
  });
  const [file, setFile] = useState(null);
  const [removePdf, setRemovePdf] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    setError("");
    if (!editing && new Date(f.dueDate) <= new Date()) return setError("Due date must be in the future.");
    if (Number(f.maxMarks) < 0) return setError("Marks cannot be negative.");
    const fd = new FormData();
    fd.append("type", "assignment");
    Object.entries(f).forEach(([k, v]) => fd.append(k, typeof v === "boolean" ? String(v) : v));
    fd.set("dueDate", new Date(f.dueDate).toISOString());
    if (file) fd.append("pdf", file);
    if (removePdf && !file) fd.append("removePdf", "true");
    onSave(fd);
  };

  const showExisting = editing && initial.pdf?.filename && !removePdf;

  return (
    <form onSubmit={submit} className="af-form">

      {/* ── HEADER BAND ─────────────────────────────── */}
      <div className="af-header">
        <div className="af-header-icon">📄</div>
        <div>
          <p className="af-header-sub">Faculty portal · Assignment</p>
          <h2 className="af-header-title">{editing ? "Edit assignment" : "Create new assignment"}</h2>
        </div>
      </div>

      {/* ── SECTION: BASICS ─────────────────────────── */}
      <div className="af-section">
        <div className="af-section-label">
          <span className="af-section-icon">📋</span> Assignment details
        </div>
        <div className="af-row">
          <div className="af-field af-full">
            <label>Assignment title <span className="af-req">*</span></label>
            <input
              required
              value={f.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="Build a REST API with Express"
            />
          </div>
        </div>
        <div className="af-row af-two">
          <div className="af-field">
            <label>Subject <span className="af-req">*</span></label>
            <input required value={f.subject} onChange={(e) => set("subject", e.target.value)} placeholder="MERN Stack Development" />
          </div>
          <div className="af-field">
            <label>Class / Division</label>
            <input value={f.classGroup} onChange={(e) => set("classGroup", e.target.value)} placeholder="TY-CSE-A" />
          </div>
        </div>
      </div>

      {/* ── SECTION: QUESTION PAPER ─────────────────── */}
      <div className="af-section">
        <div className="af-section-label">
          <span className="af-section-icon">📎</span> Question paper
        </div>
        <div className="af-field af-full">
          <label>Upload assignment PDF</label>
          <PdfUploader
            file={file}
            onChange={setFile}
            existing={showExisting ? initial.pdf : null}
            taskId={initial?._id}
            onRemoveExisting={() => setRemovePdf(true)}
          />
          {removePdf && !file && <small className="af-note">The current PDF will be removed when you save.</small>}
        </div>
        <div className="af-field af-full">
          <label>Instructions for students</label>
          <textarea
            rows={3}
            value={f.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="Describe what to submit, accepted formats, any rules…"
          />
        </div>
      </div>

      {/* ── SECTION: DEADLINE & MARKS ───────────────── */}
      <div className="af-section">
        <div className="af-section-label">
          <span className="af-section-icon">⏰</span> Deadline &amp; marks
        </div>
        <div className="af-deadline-strip">
          <div className="af-field">
            <label>Submission deadline <span className="af-req">*</span></label>
            <input
              type="datetime-local"
              required
              value={f.dueDate}
              onChange={(e) => set("dueDate", e.target.value)}
              min={editing ? undefined : toLocalInput(new Date())}
            />
          </div>
          <div className="af-marks-badge">
            <label>Max marks</label>
            <input
              type="number"
              min="0"
              required
              value={f.maxMarks}
              onChange={(e) => set("maxMarks", e.target.value)}
              className="af-marks-input"
            />
            <span className="af-marks-unit">pts</span>
          </div>
        </div>
        <label className="af-check">
          <input type="checkbox" checked={f.allowLateSubmission} onChange={(e) => set("allowLateSubmission", e.target.checked)} />
          <span>Accept late submissions after the deadline</span>
        </label>
      </div>

      {/* ── SECTION: AI EVALUATION ──────────────────── */}
      <div className="af-section">
        <div className="af-section-label">
          <span className="af-section-icon">🤖</span> AI auto-grading
        </div>
        <div className={`af-ai-box ${f.autoEvaluate ? "af-ai-on" : ""}`}>
          <label className="af-ai-toggle">
            <input
              type="checkbox"
              checked={f.autoEvaluate}
              onChange={(e) => set("autoEvaluate", e.target.checked)}
            />
            <span className="af-ai-toggle-text">
              <b>Auto-grade with Gemini AI</b>
              <small>AI reads each submission and suggests marks. You review and approve.</small>
            </span>
          </label>

          {f.autoEvaluate && (
            <div className="af-ai-fields">
              <div className="af-field af-full">
                <label>
                  Model answer
                  <span className="af-hidden-badge">🔒 hidden from students</span>
                </label>
                <textarea
                  rows={4}
                  value={f.modelAnswer}
                  onChange={(e) => set("modelAnswer", e.target.value)}
                  placeholder="Write the ideal answer here. Gemini compares each student submission against this."
                />
              </div>
              <div className="af-field af-full">
                <label>Key concepts to check for <small>(comma separated)</small></label>
                <input
                  value={f.keywords}
                  onChange={(e) => set("keywords", e.target.value)}
                  placeholder="REST, GET, POST, middleware, stateless, Express"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── SECTION: NOTIFICATIONS ──────────────────── */}
      <div className="af-section">
        <div className="af-section-label">
          <span className="af-section-icon">🔔</span> Notifications
        </div>
        <div className="af-notif-box">
          {!editing && (
            <label className="af-check">
              <input type="checkbox" checked={f.notifyStudents} onChange={(e) => set("notifyStudents", e.target.checked)} />
              <span>Email all students now <small>(PDF attached if uploaded)</small></span>
            </label>
          )}
          <label className="af-check">
            <input type="checkbox" checked={f.reminderEnabled} onChange={(e) => set("reminderEnabled", e.target.checked)} />
            <span>Remind me before the deadline</span>
          </label>
          {f.reminderEnabled && (
            <div className="af-reminder-row">
              <span className="af-muted">Send reminder</span>
              <select value={f.reminderOffset} onChange={(e) => set("reminderOffset", Number(e.target.value))}>
                {REMINDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <span className="af-muted">before deadline</span>
            </div>
          )}
        </div>
      </div>

      {error && <div className="af-error">{error}</div>}

      <div className="af-footer">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary af-submit" disabled={saving}>
          {saving ? "Saving…" : editing ? "Save changes" : "Create assignment"}
        </button>
      </div>
    </form>
  );
}
