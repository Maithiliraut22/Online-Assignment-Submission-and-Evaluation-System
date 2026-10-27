import { useEffect, useState, useCallback } from "react";
import api, { errMsg } from "../api.js";
import { Modal, Toast, fmtDate, toLocalInput } from "../components/ui.jsx";

const CATEGORIES = ["General", "Exam", "Assignment", "Holiday", "Urgent"];
const blank = { title: "", body: "", category: "General", audience: "All Students", pinned: false, expiresAt: "", notifyStudents: false };

export default function Notices() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [toast, setToast] = useState(null);
  const [cat, setCat] = useState("All");

  const flash = (msg, type = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };
  const load = useCallback(() => api.get("/notices").then((r) => setItems(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    const payload = { ...form, expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null };
    try {
      if (form._id) await api.put(`/notices/${form._id}`, payload);
      else await api.post("/notices", payload);
      setForm(null);
      load();
      flash(form._id ? "Notice updated" : "Notice published");
    } catch (err) {
      flash(errMsg(err), "err");
    }
  };

  const togglePin = async (n) => {
    await api.put(`/notices/${n._id}`, { ...n, pinned: !n.pinned });
    load();
  };

  const remove = async (n) => {
    if (!window.confirm(`Delete notice "${n.title}"?`)) return;
    await api.delete(`/notices/${n._id}`);
    load();
    flash("Notice deleted");
  };

  const shown = items.filter((n) => cat === "All" || n.category === cat);
  const expired = (n) => n.expiresAt && new Date(n.expiresAt) < new Date();

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Notice Board</h1>
          <p className="muted">Notices appear on every student's dashboard until they expire.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setForm(blank)}>+ Post notice</button>
      </header>

      <div className="toolbar">
        <div className="seg">
          {["All", ...CATEGORIES].map((c) => (
            <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <div className="card"><p className="empty">No notices to show.</p></div>}
      <div className="notice-grid">
        {shown.map((n) => (
          <article key={n._id} className={`notice cat-${n.category.toLowerCase()} ${expired(n) ? "expired" : ""}`}>
            <div className="notice-top">
              <span className="tag">{n.category}</span>
              {n.pinned && <span className="pin">📌 Pinned</span>}
              {expired(n) && <span className="badge closed">Expired</span>}
            </div>
            <h3>{n.title}</h3>
            <p>{n.body}</p>
            <footer>
              <small>{n.audience} · {fmtDate(n.createdAt)}{n.expiresAt ? ` · expires ${fmtDate(n.expiresAt)}` : ""}</small>
              <div className="actions">
                <button className="link" onClick={() => togglePin(n)}>{n.pinned ? "Unpin" : "Pin"}</button>
                <button className="link" onClick={() => setForm({ ...n, expiresAt: toLocalInput(n.expiresAt) })}>Edit</button>
                <button className="link danger" onClick={() => remove(n)}>Delete</button>
              </div>
            </footer>
          </article>
        ))}
      </div>

      {form && (
        <Modal title={form._id ? "Edit notice" : "Post a notice"} onClose={() => setForm(null)}>
          <form onSubmit={save} className="form-grid">
            <div className="span2">
              <label>Title</label>
              <input required value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Mid-term exam schedule" />
            </div>
            <div className="span2">
              <label>Message</label>
              <textarea required rows={4} value={form.body} onChange={(e) => set("body", e.target.value)} />
            </div>
            <div>
              <label>Category</label>
              <select value={form.category} onChange={(e) => set("category", e.target.value)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label>Audience</label>
              <input value={form.audience} onChange={(e) => set("audience", e.target.value)} placeholder="All Students / TY-CSE-A" />
            </div>
            <div>
              <label>Expires on (optional)</label>
              <input type="datetime-local" value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} />
            </div>
            <div className="center-v">
              <label className="check">
                <input type="checkbox" checked={form.pinned} onChange={(e) => set("pinned", e.target.checked)} /> Pin to top
              </label>
            </div>
            {!form._id && (
              <div className="span2 reminder-box">
                <label className="check">
                  <input type="checkbox" checked={form.notifyStudents} onChange={(e) => set("notifyStudents", e.target.checked)} />
                  Also email this notice to all students
                </label>
              </div>
            )}
            <div className="span2 form-foot">
              <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn btn-primary">{form._id ? "Save changes" : "Publish"}</button>
            </div>
          </form>
        </Modal>
      )}
      <Toast toast={toast} />
    </>
  );
}
