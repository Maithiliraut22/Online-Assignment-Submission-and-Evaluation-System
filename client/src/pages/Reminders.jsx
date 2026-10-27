import { useCallback, useEffect, useState } from "react";
import api, { errMsg } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Toast, fmtDate, timeLeft, REMINDER_OPTIONS } from "../components/ui.jsx";

export default function Reminders() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [toast, setToast] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const flash = (msg, type = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };
  const load = useCallback(() => api.get("/tasks").then((r) => setTasks(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const upcoming = tasks.filter((t) => new Date(t.dueDate) > new Date());

  const update = async (t, patch) => {
    try {
      await api.put(`/tasks/${t._id}/reminder`, { enabled: t.reminder.enabled, offsetMinutes: t.reminder.offsetMinutes, ...patch });
      load();
    } catch (err) {
      flash(errMsg(err), "err");
    }
  };

  const test = async (t) => {
    setBusyId(t._id);
    try {
      const { data } = await api.post(`/tasks/${t._id}/reminder/test`);
      flash(data.message);
    } catch (err) {
      flash(errMsg(err), "err");
    } finally {
      setBusyId(null);
    }
  };

  const status = (t) => {
    if (!t.reminder.enabled) return { text: "Off", cls: "closed" };
    if (t.reminder.sentAt) return { text: `Sent ${fmtDate(t.reminder.sentAt)}`, cls: "open" };
    return { text: `Scheduled ${fmtDate(t.reminder.remindAt)}`, cls: "soon" };
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Reminders</h1>
          <p className="muted">Reminders are emailed to <b>{user.email}</b> before each due date.</p>
        </div>
      </header>

      <div className="card table-card">
        {upcoming.length === 0 ? (
          <p className="empty">No upcoming assignments or tests. Create one and turn on a reminder.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Task</th><th>Due / Starts</th><th>Remind me</th><th>Status</th><th>On</th><th /></tr>
            </thead>
            <tbody>
              {upcoming.map((t) => {
                const s = status(t);
                const tl = timeLeft(t.dueDate);
                return (
                  <tr key={t._id}>
                    <td>
                      <span className={"type-dot inline " + t.type} />
                      <b>{t.title}</b>
                      <small>{t.type === "test" ? "Test" : "Assignment"} · {t.subject}</small>
                    </td>
                    <td>{fmtDate(t.dueDate)}<small>{tl.text}</small></td>
                    <td>
                      <select
                        value={t.reminder.offsetMinutes}
                        disabled={!t.reminder.enabled}
                        onChange={(e) => update(t, { offsetMinutes: Number(e.target.value) })}
                      >
                        {REMINDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </td>
                    <td><span className={"badge " + s.cls}>{s.text}</span></td>
                    <td>
                      <label className="switch">
                        <input type="checkbox" checked={t.reminder.enabled} onChange={(e) => update(t, { enabled: e.target.checked })} />
                        <span />
                      </label>
                    </td>
                    <td className="actions">
                      <button className="link" disabled={busyId === t._id} onClick={() => test(t)}>
                        {busyId === t._id ? "Sending…" : "Send test email"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="muted foot-note">The server checks every minute and sends each reminder once. If the reminder time has already passed when you enable it, it is sent within a minute.</p>
      <Toast toast={toast} />
    </>
  );
}
