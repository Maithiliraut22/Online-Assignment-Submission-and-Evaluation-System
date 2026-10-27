import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api.js";
import { useAuth } from "../auth.jsx";
import { fmtDate, timeLeft } from "../components/ui.jsx";

export default function Overview() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/dashboard")
      .then((r) => setData(r.data))
      .catch(() => setError("Could not load dashboard data."));
  }, []);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  if (error) return <div className="muted">{error}</div>;
  if (!data) return <div className="muted">Loading dashboard…</div>;
  const c = data.counts;

  const stats = [
    { label: "Assignments", value: c.assignments, to: "/faculty/assignments", tone: "blue" },
    { label: "Tests", value: c.tests, to: "/faculty/tests", tone: "violet" },
    { label: "Notices posted", value: c.notices, to: "/faculty/notices", tone: "green" },
    { label: "Active reminders", value: c.activeReminders, to: "/faculty/reminders", tone: "amber" },
  ];

  return (
    <>
      <header className="page-head">
        <div>
          <h1>{greet}, {user.name.split(" ").slice(-1)[0]}</h1>
          <p className="muted">Here is what is happening with your classes today.</p>
        </div>
        <div className="head-actions">
          <Link className="btn btn-primary" to="/faculty/assignments?new=1">+ New assignment</Link>
          <Link className="btn" to="/faculty/tests?new=1">+ New test</Link>
        </div>
      </header>

      <section className="stat-grid">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className={`stat ${s.tone}`}>
            <span>{s.label}</span>
            <b>{s.value}</b>
          </Link>
        ))}
      </section>

      <section className="two-col">
        <div className="card">
          <div className="card-head"><h3>Upcoming deadlines</h3><Link to="/faculty/reminders">Manage reminders</Link></div>
          {data.upcoming.length === 0 && <p className="empty">Nothing due. Create an assignment or test to get started.</p>}
          <ul className="list">
            {data.upcoming.map((t) => {
              const tl = timeLeft(t.dueDate);
              return (
                <li key={t._id}>
                  <div className={"type-dot " + t.type} title={t.type} />
                  <div className="grow">
                    <b>{t.title}</b>
                    <small>{t.subject}{t.classGroup ? ` · ${t.classGroup}` : ""} · {fmtDate(t.dueDate)}</small>
                  </div>
                  {t.reminder.enabled && <span className="chip" title="Email reminder on">⏰</span>}
                  <span className={"badge " + tl.cls}>{tl.text}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="card">
          <div className="card-head"><h3>Notice board</h3><Link to="/faculty/notices">View all</Link></div>
          {data.recentNotices.length === 0 && <p className="empty">No notices yet.</p>}
          <ul className="list">
            {data.recentNotices.map((n) => (
              <li key={n._id}>
                <div className="grow">
                  <b>{n.pinned && "📌 "}{n.title}</b>
                  <small>{n.category} · {n.audience} · {fmtDate(n.createdAt)}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-head"><h3>Recent submissions</h3><Link to="/faculty/submissions">View all</Link></div>
        {(data.recentSubmissions || []).length === 0 && <p className="empty">No submissions yet.</p>}
        <ul className="list">
          {(data.recentSubmissions || []).map((s) => (
            <li key={s._id}>
              <div className="grow">
                <b>{s.student?.name || "Student"}</b>
                <small>{s.task?.title} · {fmtDate(s.submittedAt)}</small>
              </div>
              <span className="badge soon">{s.status}</span>
            </li>
          ))}
        </ul>
      </section>

      {c.overdue > 0 && (
        <p className="muted foot-note">{c.overdue} of your tasks have already passed their due date.</p>
      )}
    </>
  );
}
