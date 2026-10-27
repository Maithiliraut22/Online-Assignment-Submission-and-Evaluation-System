import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

const links = [
  { to: "/faculty", label: "Overview", icon: "▦", end: true },
  { to: "/faculty/assignments", label: "Assignments", icon: "✎" },
  { to: "/faculty/submissions", label: "Submissions", icon: "★" },
  { to: "/faculty/tests", label: "Tests", icon: "✓" },
  { to: "/faculty/notices", label: "Notice Board", icon: "✉" },
  { to: "/faculty/reminders", label: "Reminders", icon: "⏰" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const initials = user.name.split(" ").filter((w) => !/^(Dr|Prof)\.?$/i.test(w)).map((w) => w[0]).slice(0, 2).join("");

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <b>Faculty Portal</b>
            <small>Assignment System</small>
          </div>
        </div>
        <nav>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => "nav-link" + (isActive ? " active" : "")}>
              <span className="nav-icon">{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">{initials}</div>
          <div className="who">
            <b>{user.name}</b>
            <small>{user.username} · {user.department || "Faculty"}</small>
          </div>
        </div>
        <button
          className="btn btn-ghost-light"
          onClick={() => {
            logout();
            nav("/login");
          }}
        >
          Sign out
        </button>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
