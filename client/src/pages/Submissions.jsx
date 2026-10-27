import { useCallback, useEffect, useState } from "react";
import api, { errMsg } from "../api.js";
import { Modal, Toast, fmtDate } from "../components/ui.jsx";

const STATUS = {
  submitted: ["soon", "Queued"],
  evaluating: ["soon", "AI checking…"],
  evaluated: ["open", "Graded"],
  failed: ["closed", "AI failed"],
  manual: ["closed", "Needs grading"],
};

// Faculty: see every submission for an assignment, the AI marks, and override them if needed.
export default function Submissions() {
  const [tasks, setTasks] = useState([]);
  const [taskId, setTaskId] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(null); // submission detail
  const [marks, setMarks] = useState("");
  const [remark, setRemark] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const flash = (msg, type = "ok") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  useEffect(() => {
    api.get("/tasks", { params: { type: "assignment" } }).then((r) => {
      setTasks(r.data);
      if (r.data.length) setTaskId(r.data[0]._id);
    });
  }, []);

  const load = useCallback(() => {
    if (!taskId) return;
    setLoading(true);
    api.get("/submissions", { params: { task: taskId } }).then((r) => setData(r.data)).finally(() => setLoading(false));
  }, [taskId]);
  useEffect(load, [load]);

  // keep refreshing while AI is still working
  useEffect(() => {
    if (!data?.stats.pending) return;
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  }, [data, load]);

  const view = async (s) => {
    const { data: full } = await api.get(`/submissions/${s._id}`);
    setOpen(full);
    setMarks(full.marks ?? "");
    setRemark(full.facultyRemark || "");
  };

  const saveMarks = async () => {
    setBusy(true);
    try {
      await api.put(`/submissions/${open._id}/marks`, { marks, remark });
      flash("Marks saved");
      setOpen(null);
      load();
    } catch (e) { flash(errMsg(e), "err"); } finally { setBusy(false); }
  };

  const reevaluate = async () => {
    if (open.marksSource === "faculty") {
      flash("Faculty-approved marks cannot be overwritten by AI re-evaluation.", "err");
      return;
    }
    setBusy(true);
    try {
      await api.post(`/submissions/${open._id}/reevaluate`);
      flash("Re-evaluated by AI");
      setOpen(null);
      load();
    } catch (e) { flash(errMsg(e), "err"); } finally { setBusy(false); }
  };

  const evaluateAll = async () => {
    setBusy(true);
    try {
      const { data: r } = await api.post("/submissions/evaluate-pending", null, { params: { task: taskId } });
      flash(`${r.evaluated} submission(s) evaluated`);
      load();
    } catch (e) { flash(errMsg(e), "err"); } finally { setBusy(false); }
  };

  const toggleRelease = async (sub) => {
    setBusy(true);
    try {
      const action = sub.released ? "unrelease" : "release";
      await api.post(`/submissions/${sub._id}/${action}`);
      flash(sub.released ? "Result hidden from student" : "Result released to student");
      load();
    } catch (e) { flash(errMsg(e), "err"); } finally { setBusy(false); }
  };

  const releaseAll = async () => {
    setBusy(true);
    try {
      const { data: r } = await api.post("/submissions/release-all", null, { params: { task: taskId } });
      flash(`${r.released} result(s) released to students`);
      load();
    } catch (e) { flash(errMsg(e), "err"); } finally { setBusy(false); }
  };

  const max = data?.task.maxMarks;
  const st = data?.stats;
  const needsGrading = data?.submissions.some((s) => ["manual", "failed"].includes(s.status));
  const hasUnreleased = data?.submissions.some((s) => s.marks !== null && !s.released);

  const aiMethodLabel = (method) => {
    if (method === "gemini") return "Gemini";
    if (method === "local") return "built-in";
    return "AI";
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Submissions</h1>
          <p className="muted">Student answers are checked by AI and the marks are filled in automatically. You can review and change any mark, then release results to students.</p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {needsGrading && <button className="btn btn-primary" disabled={busy} onClick={evaluateAll}>Evaluate pending with AI</button>}
          {hasUnreleased && <button className="btn btn-primary" disabled={busy} onClick={releaseAll}>Release all results</button>}
        </div>
      </header>

      <div className="toolbar">
        <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className="search">
          {tasks.length === 0 && <option value="">No assignments yet</option>}
          {tasks.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
        </select>
      </div>

      {st && (
        <div className="stat-row">
          <div className="card stat"><small>Submitted</small><b>{st.total}</b></div>
          <div className="card stat"><small>Graded</small><b>{st.graded}</b></div>
          <div className="card stat"><small>Average</small><b>{st.average ?? "—"}<span className="muted"> / {max}</span></b></div>
          <div className="card stat"><small>Highest</small><b>{st.highest ?? "—"}</b></div>
          <div className="card stat"><small>Lowest</small><b>{st.lowest ?? "—"}</b></div>
          <div className="card stat"><small>Late</small><b>{st.late}</b></div>
        </div>
      )}

      <div className="card table-card">
        {loading && !data ? <p className="empty">Loading…</p> : !data || data.submissions.length === 0 ? (
          <p className="empty">No submissions for this assignment yet.</p>
        ) : (
          <table>
            <thead><tr><th>Student</th><th>Submitted</th><th>Status</th><th>Marks</th><th>Marked by</th><th>Released</th><th /></tr></thead>
            <tbody>
              {data.submissions.map((s) => {
                const [cls, text] = STATUS[s.status] || ["closed", s.status];
                return (
                  <tr key={s._id}>
                    <td><b>{s.student?.name}</b><small>{s.student?.username}</small></td>
                    <td>{fmtDate(s.submittedAt)}{s.isLate && <small className="late">Late</small>}</td>
                    <td><span className={"badge " + cls}>{text}</span></td>
                    <td>{s.marks !== null ? <b className="score">{s.marks} <span className="muted">/ {max}</span></b> : <span className="muted">—</span>}</td>
                    <td>
                      {s.marksSource === "ai"
                        ? <span className="chip on">AI · {aiMethodLabel(s.ai?.method)}</span>
                        : s.marksSource === "faculty"
                        ? <span className="chip done">Faculty</span>
                        : <span className="muted">—</span>}
                    </td>
                    <td>
                      {s.marks !== null
                        ? <button
                            className={"chip " + (s.released ? "done" : "")}
                            style={{ cursor: "pointer", border: "none", background: "none", padding: 0 }}
                            disabled={busy}
                            onClick={() => toggleRelease(s)}
                            title={s.released ? "Click to hide from student" : "Click to release to student"}
                          >
                            {s.released ? "✓ Released" : "Hidden"}
                          </button>
                        : <span className="muted">—</span>}
                    </td>
                    <td className="actions"><button className="link" onClick={() => view(s)}>Review</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {open && (
        <Modal title={`${open.student?.name} (${open.student?.username})`} onClose={() => !busy && setOpen(null)} wide>
          <h4>Student's answer</h4>
          <div className="answer-box">{open.answerText}</div>

          {open.ai?.evaluatedAt && (
            <>
              <h4>AI evaluation ({aiMethodLabel(open.ai.method)}): {open.ai.marks} / {max}</h4>
              <p>{open.ai.feedback}</p>
              {open.ai.breakdown?.length > 0 && (
                <div className="breakdown">
                  {open.ai.breakdown.map((b, i) => (
                    <div key={i} className="bar-row">
                      <span>{b.criterion}</span>
                      <div className="bar"><i style={{ width: `${b.max ? (b.score / b.max) * 100 : 0}%` }} /></div>
                      <b>{b.score}/{b.max}</b>
                    </div>
                  ))}
                </div>
              )}
              {open.ai.strengths?.length > 0 && <ul className="good">{open.ai.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              {open.ai.improvements?.length > 0 && <ul className="bad">{open.ai.improvements.map((x, i) => <li key={i}>{x}</li>)}</ul>}
              {open.ai.error && <small className="late">{open.ai.error}</small>}
            </>
          )}

          <h4>Final marks</h4>
          <div className="form-grid">
            <div>
              <label>Marks (out of {max})</label>
              <input type="number" min="0" max={max} step="0.5" value={marks} onChange={(e) => setMarks(e.target.value)} />
            </div>
            <div>
              <label>Remark for student (optional)</label>
              <input value={remark} onChange={(e) => setRemark(e.target.value)} />
            </div>
            <div className="span2 form-foot">
              <button className="btn" disabled={busy || open.marksSource === "faculty"} onClick={reevaluate} title={open.marksSource === "faculty" ? "Clear faculty mark to re-run AI" : ""}>Re-run AI</button>
              <button className="btn btn-primary" disabled={busy || marks === ""} onClick={saveMarks}>Save marks</button>
            </div>
          </div>
        </Modal>
      )}
      <Toast toast={toast} />
    </>
  );
}
