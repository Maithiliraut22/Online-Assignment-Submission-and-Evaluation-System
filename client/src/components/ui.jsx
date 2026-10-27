import { useEffect } from "react";

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={"modal" + (wide ? " wide" : "")} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Toast = ({ toast }) =>
  toast ? <div className={"toast " + (toast.type || "ok")}>{toast.msg}</div> : null;

export const fmtDate = (d) =>
  new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// <input type="datetime-local"> wants local time without timezone
export const toLocalInput = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset());
  return dt.toISOString().slice(0, 16);
};

export const timeLeft = (d) => {
  const ms = new Date(d) - Date.now();
  if (ms <= 0) return { text: "Closed", cls: "closed" };
  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / 1440);
  const hrs = Math.floor((mins % 1440) / 60);
  if (days >= 1) return { text: `${days}d ${hrs}h left`, cls: days <= 2 ? "soon" : "open" };
  if (hrs >= 1) return { text: `${hrs}h ${mins % 60}m left`, cls: "soon" };
  return { text: `${mins}m left`, cls: "soon" };
};

export const REMINDER_OPTIONS = [
  { value: 60, label: "1 hour before" },
  { value: 180, label: "3 hours before" },
  { value: 1440, label: "1 day before" },
  { value: 2880, label: "2 days before" },
  { value: 4320, label: "3 days before" },
  { value: 10080, label: "1 week before" },
];

export const reminderLabel = (m) => REMINDER_OPTIONS.find((o) => o.value === m)?.label || `${m} min before`;

// Test status comes from start/end time; assignment status from the due date.
export const taskStatus = (t) => {
  const now = Date.now();
  if (t.type === "test") {
    if (now < new Date(t.startTime)) return { key: "upcoming", text: "Upcoming", cls: "soon" };
    if (now <= new Date(t.endTime)) return { key: "ongoing", text: "Ongoing", cls: "open" };
    return { key: "completed", text: "Completed", cls: "closed" };
  }
  const open = now < new Date(t.dueDate);
  return open ? { key: "open", ...timeLeft(t.dueDate) } : { key: "closed", text: "Closed", cls: "closed" };
};

export const fmtTimeOnly = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
export const fmtDay = (d) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
