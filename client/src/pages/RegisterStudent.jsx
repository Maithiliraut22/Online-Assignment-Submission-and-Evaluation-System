import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { errMsg } from "../api.js";
import { useAuth, homeFor } from "../auth.jsx";

export default function RegisterStudent() {
  const nav = useNavigate();
  const { user, loading } = useAuth();

  const [form, setForm] = useState({
    name: "",
    email: "",
    studentId: "",
    department: "",
    year: "",
    classGroup: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors]       = useState({});
  const [apiError, setApiError]   = useState("");
  const [busy, setBusy]           = useState(false);
  const [success, setSuccess]     = useState(false);
  const [showPw, setShowPw]       = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Redirect already-logged-in users.
  if (!loading && user) {
    nav(homeFor(user), { replace: true });
    return null;
  }

  if (loading) return <div className="center-screen">Loading…</div>;

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    // Clear the field error when the user starts typing.
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: "" });
    }
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim())       next.name       = "Full name is required.";
    if (!form.email.trim()) {
      next.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "Please enter a valid email address.";
    } else {
      // Reject college/institutional email addresses
      const domain = form.email.trim().split("@")[1].toLowerCase();
      const collegePatterns = [
        /\.edu$/,
        /\.edu\.[a-z]{2}$/,
        /\.ac\.[a-z]{2}$/,
        /\.ac$/,
        /\.university\./,
        /\.college\./,
        /\.institute\./,
        /\.school\./,
        /\.univ\./,
      ];
      if (collegePatterns.some((p) => p.test(domain))) {
        next.email = "Please use your personal email (e.g. Gmail, Outlook, Yahoo). College email addresses are not accepted.";
      }
    }
    if (!form.studentId.trim())  next.studentId  = "Student ID is required.";
    if (!form.department.trim()) next.department = "Department is required.";
    if (!form.year.trim())       next.year       = "Year of study is required.";
    if (!form.password) {
      next.password = "Password is required.";
    } else if (form.password.length < 8) {
      next.password = "Password must be at least 8 characters long.";
    }
    if (!form.confirmPassword) {
      next.confirmPassword = "Please confirm your password.";
    } else if (form.password !== form.confirmPassword) {
      next.confirmPassword = "Passwords do not match.";
    }
    return next;
  };

  const submit = async (e) => {
    e.preventDefault();
    setApiError("");

    const fieldErrors = validate();
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setBusy(true);
    try {
      await api.post("/auth/register-student", {
        name:       form.name.trim(),
        email:      form.email.trim().toLowerCase(),
        studentId:  form.studentId.trim(),
        department: form.department.trim(),
        year:       form.year.trim(),
        classGroup: form.classGroup.trim(),
        password:   form.password,
      });
      setSuccess(true);
    } catch (err) {
      setApiError(errMsg(err));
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
          <h1>Join the Student Portal</h1>
          <p>Create your account to access assignments, tests, and notices.</p>
          <ul>
            <li>View assignments and submit your work</li>
            <li>Check upcoming tests and deadlines</li>
            <li>Receive notices from faculty instantly</li>
          </ul>
        </div>
      </div>

      {/* Right form panel */}
      <div className="login-panel">
        {success ? (
          <div className="login-card register-success">
            <div className="register-success-icon" aria-hidden="true">✓</div>
            <h2>Registration successful!</h2>
            <p>Your student account has been created. You can now sign in.</p>
            <Link to="/login" className="btn btn-primary block">
              Go to Login
            </Link>
          </div>
        ) : (
          <form className="login-card" onSubmit={submit} noValidate>
            <span className="pill">New Student Account</span>
            <h2>Create account</h2>
            <p className="muted">Enter your details below.</p>

            {/* Full name */}
            <label htmlFor="reg-name">Full name</label>
            <input
              id="reg-name"
              name="name"
              type="text"
              value={form.name}
              onChange={change}
              placeholder="Full name"
              autoComplete="name"
              aria-describedby={errors.name ? "err-name" : undefined}
              required
            />
            {errors.name && (
              <p id="err-name" className="field-error" role="alert">
                {errors.name}
              </p>
            )}

            {/* Email address */}
            <label htmlFor="reg-email">Email address</label>
            <input
              id="reg-email"
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              placeholder="yourname@gmail.com"
              autoComplete="email"
              aria-describedby={errors.email ? "err-email" : undefined}
              required
            />
            {errors.email && (
              <p id="err-email" className="field-error" role="alert">
                {errors.email}
              </p>
            )}

            {/* Student ID */}
            <label htmlFor="reg-studentid">Student ID / Enrollment number</label>
            <input
              id="reg-studentid"
              name="studentId"
              type="text"
              value={form.studentId}
              onChange={change}
              placeholder="STU2024001"
              autoComplete="off"
              aria-describedby={errors.studentId ? "err-studentid" : undefined}
              required
            />
            {errors.studentId && (
              <p id="err-studentid" className="field-error" role="alert">
                {errors.studentId}
              </p>
            )}

            {/* Department */}
            <label htmlFor="reg-dept">Department</label>
            <input
              id="reg-dept"
              name="department"
              type="text"
              value={form.department}
              onChange={change}
              placeholder="Computer Science"
              autoComplete="organization"
              aria-describedby={errors.department ? "err-dept" : undefined}
              required
            />
            {errors.department && (
              <p id="err-dept" className="field-error" role="alert">
                {errors.department}
              </p>
            )}

            {/* Year of study */}
            <label htmlFor="reg-year">Year of study</label>
            <input
              id="reg-year"
              name="year"
              type="text"
              value={form.year}
              onChange={change}
              placeholder="1, 2, 3, 4 or First Year"
              autoComplete="off"
              aria-describedby={errors.year ? "err-year" : undefined}
              required
            />
            {errors.year && (
              <p id="err-year" className="field-error" role="alert">
                {errors.year}
              </p>
            )}

            <label htmlFor="reg-class">Class / Division (optional)</label>
            <input
              id="reg-class"
              name="classGroup"
              type="text"
              value={form.classGroup}
              onChange={change}
              placeholder="TY-CSE-A"
              autoComplete="off"
            />
            <small className="hint">Match the class your faculty puts on assignments. Leave blank to see all current work.</small>

            {/* Password */}
            <label htmlFor="reg-password">Password</label>
            <div className="pw-wrap">
              <input
                id="reg-password"
                name="password"
                type={showPw ? "text" : "password"}
                value={form.password}
                onChange={change}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                aria-describedby={errors.password ? "err-password" : undefined}
                required
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowPw((p) => !p)}
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && (
              <p id="err-password" className="field-error" role="alert">
                {errors.password}
              </p>
            )}

            {/* Confirm password */}
            <label htmlFor="reg-confirm">Confirm password</label>
            <div className="pw-wrap">
              <input
                id="reg-confirm"
                name="confirmPassword"
                type={showConfirm ? "text" : "password"}
                value={form.confirmPassword}
                onChange={change}
                placeholder="Enter password again"
                autoComplete="new-password"
                aria-describedby={errors.confirmPassword ? "err-confirm" : undefined}
                required
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
              >
                {showConfirm ? "Hide" : "Show"}
              </button>
            </div>
            {errors.confirmPassword && (
              <p id="err-confirm" className="field-error" role="alert">
                {errors.confirmPassword}
              </p>
            )}

            {apiError && (
              <div className="alert" role="alert">
                {apiError}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary block"
              disabled={busy}
            >
              {busy ? "Creating account…" : "Create account"}
            </button>

            <p className="muted center" style={{ marginTop: 18 }}>
              Already have an account?{" "}
              <Link to="/login">Sign in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
