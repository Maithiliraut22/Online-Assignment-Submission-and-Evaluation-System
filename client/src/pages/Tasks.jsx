import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api, { errMsg, openPdf } from "../api.js";
import AssignmentForm from "../components/AssignmentForm.jsx";
import TestForm from "../components/TestForm.jsx";
import { Modal, Toast, fmtDate, fmtDay, fmtTimeOnly, taskStatus, reminderLabel } from "../components/ui.jsx";

const FILTERS = {
  assignment: [["all", "All"], ["open", "Open"], ["closed", "Closed"]],
  test: [["all", "All"], ["upcoming", "Upcoming"], ["ongoing", "Ongoing"], ["completed", "Completed"]],
};

export default function Tasks({ type }) {
  const isTest = type === "test";
  const label = isTest ? "Test" : "Assignment";
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState(null); // null = closed, {} = new, task = editing
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [toast, setToast] = useState(null);
  const [saving, setSaving] = useState(false);

  const flash = (msg, t = "ok") => {
    setToast({ msg, type: t });
    setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(() => {
    setLoading(true);
    api.get("/tasks", { params: { type } }).then((r) => setItems(r.data)).finally(() => setLoading(false));
  }, [type]);

  useEffect(() => {
    setFilter("all");
    load();
  }, [load]);

  // /faculty/assignments?new=1 opens the form straight away (used by the Overview buttons)
  useEffect(() => {
    if (params.get("new")) {
      setEditor({});
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const save = async (formData) => {
    setSaving(true);
    try {
      const id = editor._id;
      if (id) await api.put(`/tasks/${id}`, formData);
      else await api.post("/tasks", formData);
      setEditor(null);
      load();
      const mailing = !id && formData.get("notifyStudents") === "true";
      flash(`${label} ${id ? "updated" : isTest ? "scheduled" : "created"}${mailing ? ". Students are being emailed." : ""}`);
    } catch (err) {
      flash(errMsg(err), "err");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t) => {
    if (!window.confirm(`Delete "${t.title}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/tasks/${t._id}`);
      load();
      flash(`${label} deleted`);
    } catch (err) {
      flash(errMsg(err), "err");
    }
  };

  const shown = items.filter((t) => {
    if (filter !== "all" && taskStatus(t).key !== filter) return false;
    const s = q.toLowerCase();
    return !s || t.title.toLowerCase().includes(s) || t.subject.toLowerCase().includes(s);
  });

  const reminderChip = (t) =>
    t.reminder.enabled ? (
      <span className={"chip " + (t.reminder.sentAt ? "done" : "on")}>{t.reminder.sentAt ? "Sent" : reminderLabel(t.reminder.offsetMinutes)}</span>
    ) : (
      <span className="chip">Off</span>
    );

  const actions = (t) => (
    <td className="actions">
      <button className="link" onClick={() => setEditor(t)}>Edit</button>
      <button className="link danger" onClick={() => remove(t)}>Delete</button>
    </td>
  );

  return (
    <>
      <header className="page-head">
        <div>
          <h1>{isTest ? "Tests" : "Assignments"}</h1>
          <p className="muted">{isTest ? "Schedule tests with start and end time, marks and rules." : "Upload assignments as PDF and set submission deadlines."}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditor({})}>+ New {label.toLowerCase()}</button>
      </header>

      <div className="toolbar">
        <input className="search" placeholder={`Search ${label.toLowerCase()}s by title or subject`} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg">
          {FILTERS[type].map(([key, text]) => (
            <button key={key} className={filter === key ? "on" : ""} onClick={() => setFilter(key)}>{text}</button>
          ))}
        </div>
      </div>

      <div className="card table-card">
        {loading ? (
          <p className="empty">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="empty">No {label.toLowerCase()}s found.</p>
        ) : isTest ? (
          <table>
            <thead>
              <tr><th>Test</th><th>Subject / Class</th><th>Schedule</th><th>Duration</th><th>Marks</th><th>Mode</th><th>Status</th><th>Reminder</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((t) => {
                const st = taskStatus(t);
                const sameDay = fmtDay(t.startTime) === fmtDay(t.endTime);
                return (
                  <tr key={t._id}>
                    <td><b>{t.title}</b><small>{t.testType}{t.numberOfQuestions ? ` · ${t.numberOfQuestions} questions` : ""}{t.negativeMarking ? " · negative marking" : ""}</small></td>
                    <td>{t.subject}<small>{t.classGroup}</small></td>
                    <td>
                      {fmtDay(t.startTime)}
                      <small>{fmtTimeOnly(t.startTime)} to {sameDay ? fmtTimeOnly(t.endTime) : fmtDate(t.endTime)}</small>
                    </td>
                    <td>{t.durationMinutes} min</td>
                    <td>{t.maxMarks}<small>pass {t.passingMarks}</small></td>
                    <td>{t.mode}{t.venue && <small className="clamp">{t.venue}</small>}</td>
                    <td><span className={"badge " + st.cls}>{st.text}</span></td>
                    <td>{reminderChip(t)}</td>
                    {actions(t)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table>
            <thead>
              <tr><th>Assignment</th><th>Subject / Class</th><th>Due</th><th>Marks</th><th>PDF</th><th>Status</th><th>Reminder</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((t) => {
                const st = taskStatus(t);
                return (
                  <tr key={t._id}>
                    <td><b>{t.title}</b>{t.description && <small className="clamp">{t.description}</small>}</td>
                    <td>{t.subject}<small>{t.classGroup}</small></td>
                    <td>{fmtDate(t.dueDate)}{t.allowLateSubmission && <small>late allowed</small>}</td>
                    <td>{t.maxMarks}</td>
                    <td>
                      {t.pdf?.filename ? (
                        <button className="pdf-link" onClick={() => openPdf(t._id)} title={t.pdf.originalName}><span className="pdf-badge">PDF</span> View</button>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                    <td><span className={"badge " + st.cls}>{st.text}</span></td>
                    <td>{reminderChip(t)}</td>
                    {actions(t)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {editor && (
        <Modal title={`${editor._id ? "Edit" : "New"} ${label.toLowerCase()}`} onClose={() => !saving && setEditor(null)} wide>
          {isTest ? (
            <TestForm initial={editor._id ? editor : null} onSave={save} onCancel={() => setEditor(null)} saving={saving} />
          ) : (
            <AssignmentForm initial={editor._id ? editor : null} onSave={save} onCancel={() => setEditor(null)} saving={saving} />
          )}
        </Modal>
      )}
      <Toast toast={toast} />
    </>
  );
}
