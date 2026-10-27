
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, homeFor } from "../auth.jsx";
import { errMsg, STUDENT_PORTAL_URL } from "../api.js";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [searchParams] = useSearchParams();

  const [tab, setTab]           = useState(searchParams.get("tab") === "faculty" ? "faculty" : "student");
  const [email, setEmail]       = useState("");         // student tab
  const [identifier, setId]     = useState("");         // faculty tab
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [busy, setBusy]         = useState(false);
  const [show, setShow]         = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  // Switch tab: clear transient state so errors / values don't bleed across.
  const switchTab = (next) => {
    setTab(next);
    setError("");
    setEmail("");
    setId("");
    setPassword("");
    setShow(false);
  };

  const currentValue = tab === "student" ? email : identifier;
  const isDisabled   = busy || !currentValue.trim() || !password;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await login(currentValue.trim(), password, tab);
      if (data.role === "student" && STUDENT_PORTAL_URL) {
        window.location.href = STUDENT_PORTAL_URL;
      } else {
        nav(data.role === "faculty" ? "/faculty" : "/student");
      }
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      {/* Left hero panel */}
      <div className="login-hero">
        <div className="hero-inner">
          <div className="brand-mark big">A</div>
          <h1>Online Assignment Submission &amp; Evaluation System</h1>
          <p>Assign work, schedule tests, publish notices and never miss a deadline.</p>
          <ul>
            <li>Faculty: create assignments (PDF) and tests with start and end time</li>
            <li>Students: view assignments, tests and notices in one place</li>
            <li>Email notifications and reminders over SMTP</li>
          </ul>
        </div>
      </div>

      {/* Right form panel */}
      <div className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <span className="pill">Faculty &amp; Student Portal</span>

          {/* Tab switcher */}
          <div className="login-tabs" role="tablist" aria-label="Login type">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "student"}
              className={tab === "student" ? "active" : ""}
              onClick={() => switchTab("student")}
            >
              Student Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "faculty"}
              className={tab === "faculty" ? "active" : ""}
              onClick={() => switchTab("faculty")}
            >
              Faculty Login
            </button>
          </div>

          <h2>Welcome back</h2>
          <p className="muted">Sign in to open your dashboard.</p>

          {/* Student tab inputs */}
          {tab === "student" && (
            <>
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email address"
                autoComplete="email"
                autoFocus
                required
              />
            </>
          )}

          {/* Faculty tab inputs */}
          {tab === "faculty" && (
            <>
              <label htmlFor="login-identifier">Email or Faculty ID</label>
              <input
                id="login-identifier"
                type="text"
                value={identifier}
                onChange={(e) => setId(e.target.value)}
                placeholder="Enter your registered email or Faculty ID"
                autoComplete="username"
                autoFocus
                required
              />
              <small className="hint">
                Faculty can sign in using their registered email or Faculty ID (e.g. FAC1001).
              </small>
            </>
          )}

          <label htmlFor="login-password">Password</label>
          <div className="pw-wrap">
            <input
              id="login-password"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="pw-toggle"
              onClick={() => setShow((p) => !p)}
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>

          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary block"
            disabled={isDisabled}
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>

          {tab === "faculty" && (
            <p className="muted center" style={{ marginTop: 18 }}>
              Faculty member joining for the first time?{" "}
              <Link to="/register-faculty">Register here</Link>
            </p>
          )}

          {tab === "student" && (
            <p className="muted center" style={{ marginTop: 18 }}>
              New student?{" "}
              <Link to="/register-student">Register as Student</Link>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
