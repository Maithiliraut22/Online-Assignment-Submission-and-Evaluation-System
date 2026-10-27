import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { errMsg, openPdf } from "../api.js";
import { Modal, Toast } from "../components/ui.jsx";
import { useAuth } from "../auth.jsx";
import { fmtDate, fmtDay, fmtTimeOnly, taskStatus } from "../components/ui.jsx";

// Student dashboard: read-only view of what faculty posted.
export default function StudentHome() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState("assignments");
  const [tasks, setTasks] = useState([]);
  const [notices, setNotices] = useState([]);
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitFor, setSubmitFor] = useState(null); // assignment being submitted
  const [answer, setAnswer] = useState("");
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState(null);
  const [detail, setDetail] = useState(null);

  const flash = (msg, type = "ok") => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };
  const loadGen = useRef(0);
  const loadSubs = () => {
    const gen = ++loadGen.current;
    return api.get("/student/submissions").then((r) => {
      if (gen === loadGen.current) setSubs(r.data);
    });
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get("/student/tasks"), api.get("/notices/public"), loadSubs()])
      .then(([t, n]) => {
        if (cancelled) return;
        setTasks(t.data);
        setNotices(n.data);
      })
      .catch((err) => { if (!cancelled) flash(errMsg(err), "err"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  // While any answer is still being graded, check again every 3 seconds.
  const waiting = subs.some((x) => ["submitted", "evaluating"].includes(x.status));
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(loadSubs, 3000);
    return () => clearInterval(id);
  }, [waiting]);

  const mine = (taskId) => subs.find((x) => x.task?._id === taskId);

  const openSubmit = (t) => { setSubmitFor(t); setAnswer(""); setFile(null); };
  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const fd = new FormData();
      fd.append("taskId", submitFor._id);
      fd.append("answerText", answer);
      if (file) fd.append("file", file);
      await api.post("/student/submissions", fd);
      setSubmitFor(null);
      await loadSubs();
      setTab("submissions");
      flash("Submitted. Your answer is being checked by AI.");
    } catch (err) {
      flash(errMsg(err), "err");
    } finally {
      setSending(false);
    }
  };

  const assignments = tasks.filter((t) => t.type === "assignment");
  const tests = tasks.filter((t) => t.type === "test");
  const tabs = [
    ["assignments", "Assignments", assignments.length],
    ["tests", "Tests", tests.length],
    ["submissions", "My Submissions", subs.length],
    ["notices", "Notice Board", notices.length],
  ];

  return (
    <div className="student-wrap">
      <header className="student-top">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <b>Student Portal</b>
            <small>Assignment System</small>
          </div>
        </div>
        <div className="student-who">
          <div>
            <b>{user.name}</b>
            <small>{user.email}</small>
          </div>
          <button className="btn" onClick={() => { logout(); nav("/login"); }}>Sign out</button>
        </div>
      </header>

      <main className="student-main">
        <h1>Hello, {user.name.split(" ")[0]}</h1>
        <p className="muted">Everything your faculty has posted for you.</p>

        <div className="seg student-tabs">
          {tabs.map(([key, text, count]) => (
            <button key={key} className={tab === key ? "on" : ""} onClick={() => setTab(key)}>{text} ({count})</button>
          ))}
        </div>

        {loading && <p className="muted">Loading…</p>}

        {!loading && tab === "assignments" && (
          <div className="card table-card">
            {assignments.length === 0 ? <p className="empty">No assignments yet.</p> : (
              <table>
                <thead><tr><th>Assignment</th><th>Subject</th><th>Faculty</th><th>Due</th><th>Marks</th><th>Question paper</th><th>Status</th><th>Submission</th></tr></thead>
                <tbody>
                  {assignments.map((t) => {
                    const st = taskStatus(t);
                    return (
                      <tr key={t._id}>
                        <td><b>{t.title}</b>{t.description && <small className="clamp">{t.description}</small>}</td>
                        <td>{t.subject}<small>{t.classGroup}</small></td>
                        <td>{t.faculty?.name}</td>
                        <td>{fmtDate(t.dueDate)}{t.allowLateSubmission && <small>late allowed</small>}</td>
                        <td>{t.maxMarks}</td>
                        <td>{t.pdf ? <button className="pdf-link" onClick={() => openPdf(t._id)}><span className="pdf-badge">PDF</span> Open</button> : <span className="muted">None</span>}</td>
                        <td><span className={"badge " + st.cls}>{st.text}</span></td>
                        <td>
                          {mine(t._id) ? (
                            <>
                              <span className="chip done">
                                Submitted
                                {mine(t._id).released && mine(t._id).marks !== null
                                  ? ` · ${mine(t._id).marks}/${t.maxMarks}`
                                  : ""}
                              </span>
                              {/* Allow resubmit while open and not locked by faculty */}
                              {(st.key === "open" || t.allowLateSubmission) &&
                                mine(t._id).marksSource !== "faculty" && (
                                  <button
                                    className="btn btn-sm"
                                    style={{ marginLeft: 6 }}
                                    onClick={() => openSubmit(t)}
                                  >
                                    Resubmit
                                  </button>
                                )}
                            </>
                          ) : st.key === "open" || t.allowLateSubmission ? (
                            <button className="btn btn-primary btn-sm" onClick={() => openSubmit(t)}>Submit</button>
                          ) : <span className="muted">Closed</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {!loading && tab === "submissions" && (
          <div className="card table-card">
            {subs.length === 0 ? <p className="empty">You have not submitted anything yet.</p> : (
              <table>
                <thead><tr><th>Assignment</th><th>Submitted</th><th>Status</th><th>Marks</th><th /></tr></thead>
                <tbody>
                  {subs.map((x) => {
                    const isReleased = !!x.released;
                    const isPending = ["submitted", "evaluating"].includes(x.status);
                    const statusLabel = isReleased ? "Graded" : x.status === "manual" ? "Awaiting faculty" : isPending ? "Being checked…" : "Awaiting release";
                    const statusCls = isReleased ? "open" : "soon";
                    return (
                      <tr key={x._id}>
                        <td><b>{x.task?.title}</b><small>{x.task?.subject}</small></td>
                        <td>{fmtDate(x.submittedAt)}{x.isLate && <small>late</small>}</td>
                        <td><span className={"badge " + statusCls}>{statusLabel}</span></td>
                        <td>
                          {isReleased
                            ? <><b className="score">{x.marks} <span className="muted">/ {x.task?.maxMarks}</span></b>
                                {x.marksSource === "ai" && <small>marked by AI</small>}
                                {x.marksSource === "faculty" && <small>reviewed by faculty</small>}</>
                            : <span className="muted">—</span>}
                        </td>
                        <td className="actions">
                          {isReleased && <button className="link" onClick={() => setDetail(x)}>View feedback</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {!loading && tab === "tests" && (
          <div className="card table-card">
            {tests.length === 0 ? <p className="empty">No tests scheduled.</p> : (
              <table>
                <thead><tr><th>Test</th><th>Subject</th><th>Schedule</th><th>Duration</th><th>Marks</th><th>Mode</th><th>Status</th></tr></thead>
                <tbody>
                  {tests.map((t) => {
                    const st = taskStatus(t);
                    return (
                      <tr key={t._id}>
                        <td>
                          <b>{t.title}</b>
                          <small>{t.testType}{t.numberOfQuestions ? ` · ${t.numberOfQuestions} questions` : ""}{t.negativeMarking ? " · negative marking" : ""}</small>
                          {t.description && <small className="clamp">{t.description}</small>}
                        </td>
                        <td>{t.subject}<small>{t.classGroup}</small></td>
                        <td>{fmtDay(t.startTime)}<small>{fmtTimeOnly(t.startTime)} to {fmtTimeOnly(t.endTime)}</small></td>
                        <td>{t.durationMinutes} min</td>
                        <td>{t.maxMarks}<small>pass {t.passingMarks}</small></td>
                        <td>{t.mode}{t.venue && <small className="clamp">{t.venue}</small>}</td>
                        <td><span className={"badge " + st.cls}>{st.text}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {!loading && tab === "notices" && (
          notices.length === 0 ? <div className="card"><p className="empty">No notices.</p></div> : (
            <div className="notice-grid">
              {notices.map((n) => (
                <article key={n._id} className={`notice cat-${n.category.toLowerCase()}`}>
                  <div className="notice-top">
                    <span className="tag">{n.category}</span>
                    {n.pinned && <span className="pin">📌 Pinned</span>}
                  </div>
                  <h3>{n.title}</h3>
                  <p>{n.body}</p>
                  <footer><small>{n.faculty?.name} · {fmtDate(n.createdAt)}</small></footer>
                </article>
              ))}
            </div>
          )
        )}
      </main>

      {submitFor && (
        <Modal title={`Submit: ${submitFor.title}`} onClose={() => !sending && setSubmitFor(null)} wide>
          <form onSubmit={send} className="form-grid">
            <div className="span2">
              <label>Your answer</label>
              <textarea rows={9} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type your answer here…" />
            </div>
            <div className="span2">
              <label>Or upload a PDF / TXT file (optional)</label>
              <input type="file" accept=".pdf,.txt" onChange={(e) => setFile(e.target.files[0] || null)} />
            </div>
            <div className="span2 form-foot">
              <button type="button" className="btn" onClick={() => setSubmitFor(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={sending || (!answer.trim() && !file)}>{sending ? "Submitting…" : "Submit answer"}</button>
            </div>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={detail.task?.title} onClose={() => setDetail(null)} wide>
          <div className="score-big">{detail.marks}<span> / {detail.task?.maxMarks}</span></div>
          {detail.ai?.feedback && <p>{detail.ai.feedback}</p>}
          {detail.facultyRemark && <p className="remark"><b>Faculty remark:</b> {detail.facultyRemark}</p>}
          {detail.ai?.strengths?.length > 0 && <><h4>What went well</h4><ul>{detail.ai.strengths.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
          {detail.ai?.improvements?.length > 0 && <><h4>How to improve</h4><ul>{detail.ai.improvements.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        </Modal>
      )}
      <Toast toast={toast} />
    </div>
  );
}
