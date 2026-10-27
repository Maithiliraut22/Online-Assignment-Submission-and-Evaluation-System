# Implementation Plan: Separate Student and Faculty Login

## Root Cause Analysis

The current `POST /api/auth/login` endpoint in `server/routes/auth.js` queries
the user by email or username and verifies the password — but it never checks
whether the caller intended to log in as a student or faculty member. The
frontend (`client/src/pages/Login.jsx`) has a single combined form and
`auth.jsx` always sends the identifier under the key `username`. Consequently a
student who happens to know a faculty email can authenticate and be redirected to
`/faculty`, and vice versa.

The fix has three layers:
1. **Backend**: add a `loginType` field to the login request and reject logins
   where `loginType` does not match the user's actual `role`.
2. **Frontend — auth context**: forward `loginType` as a new parameter on
   `login()`.
3. **Frontend — Login page**: split the single form into two tabs (Student /
   Faculty), each with its own input semantics and labels.

No MongoDB records need to be modified. No seed scripts should be run. The
`protect`, `studentOnly`, and `facultyOnly` middleware already exist and are
already applied correctly — no route-level changes are required except the
notices `/public` endpoint (detail in step 4).

---

## Step-by-Step Plan

---

### Step 1 — Add `loginType` enforcement to the backend login route

**What to do:**

In `server/routes/auth.js`, inside the `POST /login` handler, read the new
`loginType` field from `req.body`. Validate that it is either `'student'` or
`'faculty'`. After the user is found and the password is verified, compare
`loginType` against `user.role`; if they do not match return `HTTP 403` with a
clear message. No other logic in the file changes.

**Exact diff — `server/routes/auth.js`:**

Locate the block that begins:

```js
router.post("/login", async (req, res) => {
  try {
    const identifier = String(
      req.body.username ?? req.body.email ?? ""
    ).trim();
    const password = String(req.body.password || "");

    if (!identifier || !password) {
      return res.status(400).json({
        message: "Email or ID and password are required.",
      });
    }
```

Replace the entire `router.post("/login", ...)` handler with the following:

```js
router.post("/login", async (req, res) => {
  try {
    const identifier = String(
      req.body.username ?? req.body.email ?? ""
    ).trim();
    const password   = String(req.body.password  || "");
    const loginType  = String(req.body.loginType || "").toLowerCase();

    if (!identifier || !password) {
      return res.status(400).json({
        message: "Email or ID and password are required.",
      });
    }

    if (loginType !== "student" && loginType !== "faculty") {
      return res.status(400).json({
        message: "Please select Student Login or Faculty Login.",
      });
    }

    const query = identifier.includes("@")
      ? { email: identifier.toLowerCase() }
      : { username: normalizeUsername(identifier) };

    const user = await User.findOne(query).select("+password");

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({
        message: "Invalid email/ID or password.",
      });
    }

    // Role mismatch: the account exists but is not the right type.
    if (user.role !== loginType) {
      const attempted = loginType === "student" ? "Student Login" : "Faculty Login";
      const actual    = user.role  === "faculty"  ? "Faculty Login"  : "Student Login";
      return res.status(403).json({
        message: `This account is not registered as a ${loginType}. Please use ${actual}.`,
      });
    }

    return res.json({
      token: sign(user),
      role: user.role,
      redirectTo:
        user.role === "faculty"
          ? "/faculty"
          : process.env.STUDENT_PORTAL_URL || "/student",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
});
```

**Files to modify:** `d:\faculty-dashboard\server\routes\auth.js`

**Verify:** Start the backend (`cd server && npm run dev`), then run the
following curl commands and confirm the expected HTTP status codes:

```
# Should succeed (replace with a real faculty credential):
curl -s -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"<faculty_email>","password":"<pwd>","loginType":"faculty"}' | jq .role

# Should return 403 when a student credential is submitted to facultyLogin:
curl -s -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"<student_email>","password":"<pwd>","loginType":"faculty"}' | jq .message

# Should return 400 when loginType is missing:
curl -s -X POST http://localhost:5001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"x","password":"y"}' | jq .message
```

---

### Step 2 — Update `auth.jsx` to accept and forward `loginType`

**What to do:**

Change the `login` function signature from `login(identifier, password)` to
`login(identifier, password, loginType)`. Pass `loginType` in the request body.
Keep the `username` key as-is (the backend already reads `req.body.username ??
req.body.email`, so this is safe for both email-based student login and ID-based
faculty login).

**Exact replacement in `client/src/auth.jsx`:**

Replace:

```js
  // identifier = registered email or ID (e.g. FAC1001). Works for faculty and students.
  const login = async (identifier, password) => {
    const { data } = await api.post("/auth/login", { username: identifier, password });
    localStorage.setItem("portal_token", data.token);
    setUser(data.user);
    return data;
  };
```

With:

```js
  // identifier = registered email (students) or email/ID (faculty).
  // loginType  = 'student' | 'faculty'
  const login = async (identifier, password, loginType) => {
    const { data } = await api.post("/auth/login", {
      username: identifier,
      password,
      loginType,
    });
    localStorage.setItem("portal_token", data.token);
    setUser(data.user);
    return data;
  };
```

No other changes to `auth.jsx`.

**Files to modify:** `d:\faculty-dashboard\client\src\auth.jsx`

**Verify:** The file compiles cleanly when the React dev server starts
(`cd client && npm start`). No runtime errors in the browser console on the
login page.

---

### Step 3 — Redesign `Login.jsx` with Student / Faculty tabs

**What to do:**

Replace the entire `Login.jsx` file content with the two-tab design described
below. Keep all existing class names (`login-page`, `login-hero`, `login-card`,
`btn-primary`, `pw-wrap`, `pw-toggle`, `alert`, `pill`, `hint`, etc.) so no CSS
changes are required for those elements. The only new CSS class needed is
`.login-tabs` (tab switcher); add it in Step 4.

The new component must:

1. Maintain a `tab` state: `'student' | 'faculty'`, defaulting to `'student'`.
2. Share `password`, `show` (show/hide toggle), `error`, and `busy` state
   between both tabs.
3. Reset `error` and `identifier`/`email` when the active tab changes.
4. **Student tab** — inputs: email (`type="email"`, `autoComplete="email"`) +
   password + show/hide toggle. Label text: "Email address". Placeholder: "Enter
   your registered email address".
5. **Faculty tab** — inputs: identifier (`type="text"`,
   `autoComplete="username"`) + password + show/hide toggle. Label text: "Email
   or Faculty ID". Placeholder: "Enter your registered email or Faculty ID".
6. On submit, call `login(value, password, tab)` — where `value` is the email
   field for the student tab and the identifier field for the faculty tab, and
   `tab` is the current tab string (`'student'` or `'faculty'`).
7. After a successful login, use the same redirect logic as today:
   - if `data.role === 'student'` and `STUDENT_PORTAL_URL` is set →
     `window.location.href = STUDENT_PORTAL_URL`
   - otherwise → `nav(data.role === 'faculty' ? '/faculty' : '/student')`
8. The "Faculty member joining for the first time?" register link stays, shown
   only when the faculty tab is active.
9. Keep the `<Navigate to={homeFor(user)} replace />` guard at the top.

**Complete replacement file content for
`d:\faculty-dashboard\client\src\pages\Login.jsx`:**

```jsx
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth, homeFor } from "../auth.jsx";
import { errMsg, STUDENT_PORTAL_URL } from "../api.js";

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();

  const [tab, setTab]           = useState("student");   // 'student' | 'faculty'
  const [email, setEmail]       = useState("");          // student tab
  const [identifier, setId]     = useState("");          // faculty tab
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
      {/* Left hero panel — unchanged */}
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
              Students can sign in using their existing registered email.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
```

**Files to modify:** `d:\faculty-dashboard\client\src\pages\Login.jsx`

**Verify:** `cd client && npm start` — the login page loads with two tabs.
Clicking "Faculty Login" shows "Email or Faculty ID". Clicking "Student Login"
shows "Email address". No console errors.

---

### Step 4 — Add `.login-tabs` CSS to `styles.css`

**What to do:**

Append the following block to the end of the `/* ---------- login ---------- */`
section (around line 156, just before the `@media (max-width: 860px)` rule).
This styles the tab switcher using only the existing CSS variables — no new
variables are introduced.

**Insert after the line `.login-card .muted.center { margin-top: 20px; }`:**

```css
/* Login tab switcher */
.login-tabs {
  display: flex;
  background: #e9edf6;
  border-radius: 10px;
  padding: 3px;
  gap: 0;
  margin: 18px 0 4px;
}
.login-tabs button {
  flex: 1;
  border: 0;
  background: transparent;
  padding: 9px 14px;
  border-radius: 8px;
  font: inherit;
  font-weight: 600;
  font-size: 13.5px;
  color: var(--muted);
  cursor: pointer;
  transition: background 0.15s, color 0.15s, box-shadow 0.15s;
}
.login-tabs button.active {
  background: #fff;
  color: var(--primary);
  box-shadow: var(--shadow);
}
.login-tabs button:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}
```

**Files to modify:** `d:\faculty-dashboard\client\src\styles.css`

**Verify:** After saving, the browser hot-reloads and the tab switcher displays
with a white active pill on a light grey background, matching the `.seg` pattern
used elsewhere in the app. The active tab button is blue-coloured text.

---

### Step 5 — Confirm backend route guards are already correct (no changes needed)

This step is informational and requires no code changes. Verify the existing
state:

| Route file | Middleware applied | Student access | Faculty access |
|---|---|---|---|
| `routes/dashboard.js` | `protect, facultyOnly` | ❌ blocked (403) | ✅ |
| `routes/tasks.js` | `/:id/file` → `protect` only; everything else → `protect, facultyOnly` | File view only | ✅ full |
| `routes/submissions.js` | `protect, facultyOnly` | ❌ blocked | ✅ |
| `routes/notices.js` | `/public` → `protect` only; rest → `protect, facultyOnly` | Public notices only | ✅ full |
| `routes/student.js` | `protect, studentOnly` | ✅ | ❌ blocked (403) |
| `routes/auth.js` | open for `/login`, `/register-faculty`; `protect` for `/me` | ✅ | ✅ |

The `protect` + `studentOnly` / `facultyOnly` guards in
`server/middleware/auth.js` are already correct. The frontend `<Protected
role="...">` wrapper in `App.jsx` is already correct. No changes required to
either file.

**Verify:** After completing steps 1–4, restart the backend and frontend. Then:

1. Log in as a student → land on `/student`, confirm `/api/dashboard` returns
   403 (browser DevTools → Network tab).
2. Log in as a faculty → land on `/faculty`, confirm `/api/student/tasks`
   returns 403.

---

### Step 6 — End-to-end smoke test checklist

Run each case manually after all changes are deployed:

| # | Test case | Expected outcome |
|---|---|---|
| 1 | Student tab + valid student email + correct password | `/student` dashboard opens |
| 2 | Faculty tab + valid faculty email or FAC-ID + correct password | `/faculty` dashboard opens |
| 3 | Student tab + faculty email + correct faculty password | HTTP 403 → "This account is not registered as a student. Please use Faculty Login." |
| 4 | Faculty tab + student email + correct student password | HTTP 403 → "This account is not registered as a faculty. Please use Student Login." |
| 5 | Either tab + unregistered email + any password | HTTP 401 → "Invalid email/ID or password." |
| 6 | Either tab + correct email + wrong password | HTTP 401 → "Invalid email/ID or password." |
| 7 | Directly visit `/faculty` while not logged in | Redirected to `/login` |
| 8 | Directly visit `/student` while not logged in | Redirected to `/login` |
| 9 | Logged in as student, GET `/api/dashboard` directly | HTTP 403 |
| 10 | Logged in as faculty, GET `/api/student/tasks` directly | HTTP 403 |
| 11 | Logout, switch roles and log in again | Previous user's role is not retained |
| 12 | MongoDB records unchanged | Verify via `db.users.find({})` — no documents modified |

---

## Implementation Notes

**Iteration 1 — completed**

Changes applied:
- `server/routes/auth.js`: Added `loginType` param (`'student'|'faculty'`); returns HTTP 400 if missing/invalid, HTTP 403 with clear message if `loginType !== user.role`. All existing login logic (email/username detection, bcrypt, JWT) preserved.
- `client/src/auth.jsx`: Updated `login(identifier, password, loginType)` to accept and forward `loginType` in the request body.
- `client/src/pages/Login.jsx`: Full rewrite with two-tab UI (Student Login / Faculty Login). Student tab uses `type="email"`, faculty tab uses `type="text"` for email-or-ID. Tab switches clear all state. Role-mismatch 403 errors are displayed. Redirect uses `data.role` from backend response.
- `client/src/styles.css`: Appended `.login-tabs` CSS block (pill-style tab switcher matching existing `.seg` pattern).

No other files changed. No DB operations performed.

**Verification run:**
- `node --check server/routes/auth.js` → OK
- `npm run build` (client) → `Compiled successfully` (84.8 kB gzipped JS, 4.09 kB CSS)

