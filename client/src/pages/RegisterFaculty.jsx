
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { errMsg } from "../api.js";
import api from "../api.js";
import { useAuth } from "../auth.jsx";


export default function RegisterFaculty() {
  const nav = useNavigate();
  const { user, loading } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    department: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [success, setSuccess] = useState(false);

  if (loading) return <div className="center-screen">Loading…</div>;
  if (user) {
    nav(user.role === "faculty" ? "/faculty" : "/student", { replace: true });
    return null;
  }

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password.length < 6) {
      setError("Password must contain at least 6 characters.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      await api.post("/auth/register-faculty", {
        name: form.name,
        email: form.email,
        department: form.department,
        password: form.password,
      });
      // Do NOT auto-login — show success and let the faculty sign in manually.
      setSuccess(true);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <div className="hero-inner">
          <div className="brand-mark big">A</div>
          <h1>Faculty Registration</h1>
          <p>
            Create your faculty account to manage assignments, tests,
            submissions, notices and reminders.
          </p>
          <ul>
            <li>Register with your own name and email address</li>
            <li>Choose your department and a secure password</li>
            <li>Your dashboard will display your own profile</li>
          </ul>
        </div>
      </div>

      <div className="login-panel">
        {success ? (
          <div className="login-card register-success">
            <div className="register-success-icon">✓</div>
            <h2>Account created!</h2>
            <p>Your faculty account has been registered successfully. You can now sign in using your email and password.</p>
            <Link to="/login?tab=faculty" className="btn btn-primary block" style={{ textAlign: "center", textDecoration: "none" }}>
              Go to Login
            </Link>
          </div>
        ) : (
          <form className="login-card" onSubmit={submit}>
            <span className="pill">New Faculty Account</span>
            <h2>Create account</h2>
            <p className="muted">Enter your details below.</p>

            <label>Full name</label>
            <input
              name="name"
              value={form.name}
              onChange={change}
              placeholder="Full name"
              autoComplete="name"
              required
            />

            <label>Email address</label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={change}
              placeholder="you@college.edu"
              autoComplete="email"
              required
            />

            <label>Department</label>
            <input
              name="department"
              value={form.department}
              onChange={change}
              placeholder="Computer Science"
              required
            />

            <label>Password</label>
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={form.password}
              onChange={change}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              minLength={6}
              required
            />

            <label>Confirm password</label>
            <input
              type={showPassword ? "text" : "password"}
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={change}
              placeholder="Enter password again"
              autoComplete="new-password"
              required
            />

            <label className="check" style={{ marginTop: 12 }}>
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
              />
              Show password
            </label>

            {error && <div className="alert">{error}</div>}

            <button className="btn btn-primary block" disabled={busy} type="submit">
              {busy ? "Creating account…" : "Register as Faculty"}
            </button>

            <p className="muted center">
              Already registered? <Link to="/login">Sign in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
