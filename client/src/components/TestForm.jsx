import { useState } from "react";
import { toLocalInput, REMINDER_OPTIONS } from "./ui.jsx";

export const TEST_TYPES = ["Unit Test", "Mid-Term", "Final Exam", "Quiz", "Practical", "Viva"];

const minutesBetween = (a, b) => (a && b ? Math.round((new Date(b) - new Date(a)) / 60000) : 0);
const fmtWindow = (mins) => {
  if (!mins) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m > 0 ? m + "m" : ""}`.trim() : `${m}m`;
};

export default function TestForm({ initial, onSave, onCancel, saving }) {
  const editing = !!initial?._id;
  const [f, setF] = useState({
    title:             initial?.title || "",
    subject:           initial?.subject || "",
    classGroup:        initial?.classGroup || "",
    testType:          initial?.testType || "Unit Test",
    mode:              initial?.mode || "Online",
    venue:             initial?.venue || "",
    startTime:         toLocalInput(initial?.startTime),
    endTime:           toLocalInput(initial?.endTime),
    durationMinutes:   initial?.durationMinutes ?? 60,
    maxMarks:          initial?.maxMarks ?? 50,
    passingMarks:      initial?.passingMarks ?? 20,
    numberOfQuestions: initial?.numberOfQuestions ?? 0,
    negativeMarking:   initial?.negativeMarking || false,
    attemptsAllowed:   initial?.attemptsAllowed ?? 1,
    description:       initial?.description || "",
    notifyStudents:    false,
    reminderEnabled:   initial ? initial.reminder.enabled : true,
    reminderOffset:    initial?.reminder?.offsetMinutes || 1440,
  });
  const [error, setError] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const windowMin = minutesBetween(f.startTime, f.endTime);
  const passPercent = f.maxMarks > 0 ? Math.round((f.passingMarks / f.maxMarks) * 100) : 0;

  const submit = (e) => {
    e.preventDefault();
    setError("");
    if (!editing && new Date(f.startTime) <= new Date()) return setError("Start time must be in the future.");
    if (new Date(f.endTime) <= new Date(f.startTime)) return setError("End time must be after start time.");
    if (Number(f.durationMinutes) > windowMin) return setError(`Duration (${f.durationMinutes} min) exceeds the test window (${windowMin} min).`);
    if (Number(f.passingMarks) > Number(f.maxMarks)) return setError("Passing marks cannot exceed total marks.");
    const fd = new FormData();
    fd.append("type", "test");
    Object.entries(f).forEach(([k, v]) => fd.append(k, typeof v === "boolean" ? String(v) : v));
    fd.set("startTime", new Date(f.startTime).toISOString());
    fd.set("endTime", new Date(f.endTime).toISOString());
    onSave(fd);
  };

  return (
    <form onSubmit={submit} className="tf-form">

      {/* ── HEADER BAND ─────────────────────────────── */}
      <div className="tf-header">
        <div className="tf-header-icon">📝</div>
        <div>
          <p className="tf-header-sub">Faculty portal · Examination</p>
          <h2 className="tf-header-title">{editing ? "Edit test" : "Schedule a test"}</h2>
        </div>
      </div>

      {/* ── SECTION: TEST DETAILS ───────────────────── */}
      <div className="tf-section">
        <div className="tf-section-label">
          <span className="tf-section-icon">🎓</span> Test details
        </div>

        <div className="tf-field tf-full">
          <label>Test title <span className="tf-req">*</span></label>
          <input required value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Unit Test 2 – React Hooks" />
        </div>

        <div className="tf-row tf-two">
          <div className="tf-field">
            <label>Subject <span className="tf-req">*</span></label>
            <input required value={f.subject} onChange={(e) => set("subject", e.target.value)} placeholder="MERN Stack Development" />
          </div>
          <div className="tf-field">
            <label>Class / Division</label>
            <input value={f.classGroup} onChange={(e) => set("classGroup", e.target.value)} placeholder="TY-CSE-A" />
          </div>
        </div>

        {/* Test type pills */}
        <div className="tf-field tf-full">
          <label>Test type</label>
          <div className="tf-type-pills">
            {TEST_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className={"tf-type-pill" + (f.testType === t ? " active" : "")}
                onClick={() => set("testType", t)}
              >{t}</button>
            ))}
          </div>
        </div>

        {/* Online / Offline mode toggle */}
        <div className="tf-field tf-full">
          <label>Mode</label>
          <div className="tf-mode-toggle">
            {["Online", "Offline"].map((m) => (
              <button
                key={m}
                type="button"
                className={"tf-mode-btn" + (f.mode === m ? " active" : "")}
                onClick={() => set("mode", m)}
              >
                {m === "Online" ? "🌐 Online" : "🏫 Offline / In-person"}
              </button>
            ))}
          </div>
        </div>

        <div className="tf-field tf-full">
          <label>{f.mode === "Online" ? "Platform / test link (optional)" : "Room / venue"}</label>
          <input
            value={f.venue}
            onChange={(e) => set("venue", e.target.value)}
            placeholder={f.mode === "Online" ? "https://forms.google.com/… or MS Teams link" : "Room 304, Block B"}
          />
        </div>
      </div>

      {/* ── SECTION: SCHEDULE ───────────────────────── */}
      <div className="tf-section">
        <div className="tf-section-label">
          <span className="tf-section-icon">🗓</span> Schedule
        </div>

        <div className="tf-schedule-card">
          <div className="tf-time-block">
            <span className="tf-time-label tf-start-label">START</span>
            <div className="tf-field">
              <label>Date &amp; time</label>
              <input
                type="datetime-local"
                required
                value={f.startTime}
                onChange={(e) => set("startTime", e.target.value)}
                min={editing ? undefined : toLocalInput(new Date())}
              />
            </div>
          </div>

          <div className="tf-time-arrow">
            {windowMin > 0
              ? <><span className="tf-window-label">{fmtWindow(windowMin)}</span><span className="tf-arrow">→</span></>
              : <span className="tf-arrow">→</span>}
          </div>

          <div className="tf-time-block">
            <span className="tf-time-label tf-end-label">END</span>
            <div className="tf-field">
              <label>Date &amp; time</label>
              <input
                type="datetime-local"
                required
                value={f.endTime}
                onChange={(e) => set("endTime", e.target.value)}
                min={f.startTime || undefined}
              />
            </div>
          </div>
        </div>

        <div className="tf-row tf-two">
          <div className="tf-field">
            <label>Duration per student (minutes) <span className="tf-req">*</span></label>
            <input type="number" min="5" required value={f.durationMinutes} onChange={(e) => set("durationMinutes", e.target.value)} />
            {windowMin > 0 && Number(f.durationMinutes) !== windowMin && (
              <button type="button" className="tf-link" onClick={() => set("durationMinutes", windowMin)}>
                Use full window ({fmtWindow(windowMin)})
              </button>
            )}
          </div>
          <div className="tf-field">
            <label>Number of questions</label>
            <input type="number" min="0" value={f.numberOfQuestions} onChange={(e) => set("numberOfQuestions", e.target.value)} />
          </div>
        </div>
      </div>

      {/* ── SECTION: MARKING SCHEME ─────────────────── */}
      <div className="tf-section">
        <div className="tf-section-label">
          <span className="tf-section-icon">📊</span> Marking scheme
        </div>

        <div className="tf-marks-grid">
          <div className="tf-marks-card tf-marks-total">
            <span className="tf-marks-big">{f.maxMarks || "—"}</span>
            <label>Total marks</label>
            <input type="number" min="1" required value={f.maxMarks} onChange={(e) => set("maxMarks", e.target.value)} />
          </div>
          <div className="tf-marks-card tf-marks-pass">
            <span className="tf-marks-big">{f.passingMarks || "—"}</span>
            <label>Passing marks <small>({passPercent}%)</small></label>
            <input type="number" min="0" required value={f.passingMarks} onChange={(e) => set("passingMarks", e.target.value)} />
          </div>
          <div className="tf-marks-card">
            <span className="tf-marks-big">{f.attemptsAllowed || 1}</span>
            <label>Attempts allowed</label>
            <input type="number" min="1" value={f.attemptsAllowed} onChange={(e) => set("attemptsAllowed", e.target.value)} />
          </div>
        </div>

        <div className={`tf-negative-box ${f.negativeMarking ? "tf-negative-on" : ""}`}>
          <label className="tf-check">
            <input type="checkbox" checked={f.negativeMarking} onChange={(e) => set("negativeMarking", e.target.checked)} />
            <span>
              <b>Negative marking</b>
              <small>{f.negativeMarking ? " — marks will be deducted for wrong answers" : " — no penalty for wrong answers"}</small>
            </span>
          </label>
        </div>
      </div>

      {/* ── SECTION: INSTRUCTIONS ───────────────────── */}
      <div className="tf-section">
        <div className="tf-section-label">
          <span className="tf-section-icon">📋</span> Instructions for students
        </div>
        <div className="tf-field tf-full">
          <textarea
            rows={4}
            value={f.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="Syllabus covered, allowed materials, calculator policy, rules…"
          />
        </div>
      </div>

      {/* ── SECTION: NOTIFICATIONS ──────────────────── */}
      <div className="tf-section">
        <div className="tf-section-label">
          <span className="tf-section-icon">🔔</span> Notifications
        </div>
        <div className="tf-notif-box">
          {!editing && (
            <label className="tf-check">
              <input type="checkbox" checked={f.notifyStudents} onChange={(e) => set("notifyStudents", e.target.checked)} />
              <span>Email all students the test details now</span>
            </label>
          )}
          <label className="tf-check">
            <input type="checkbox" checked={f.reminderEnabled} onChange={(e) => set("reminderEnabled", e.target.checked)} />
            <span>Remind me before the test starts</span>
          </label>
          {f.reminderEnabled && (
            <div className="tf-reminder-row">
              <span className="tf-muted">Send reminder</span>
              <select value={f.reminderOffset} onChange={(e) => set("reminderOffset", Number(e.target.value))}>
                {REMINDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <span className="tf-muted">before test</span>
            </div>
          )}
        </div>
      </div>

      {error && <div className="tf-error">{error}</div>}

      <div className="tf-footer">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button className="btn tf-submit-btn" disabled={saving}>
          {saving ? "Saving…" : editing ? "Save changes" : "Schedule test"}
        </button>
      </div>
    </form>
  );
}
