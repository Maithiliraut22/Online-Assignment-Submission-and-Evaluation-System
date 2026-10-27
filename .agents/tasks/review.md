# Separate Student and Faculty Login

The change splits a single combined login form into a two-tab interface (Student Login / Faculty Login), enforces `loginType` on the backend so the server rejects any credential that doesn't match the account's stored role, and wires `loginType` through the auth context into the API call. Role-based routing in `App.jsx` and all middleware guards already existed and needed no changes. The result closes the original bug where a student submitting on the faculty tab could be redirected to `/faculty`.

**Watch for:** (1) **confirmed** — `loginType` is now a *required* field; the backend returns HTTP 400 if it is absent, breaking any non-browser client or integration test that calls `/api/auth/login` without `loginType`. (2) **possible** — `STUDENT_PORTAL_URL` redirect bypasses React Router; a misconfigured non-empty env var sends students to the wrong URL.

**Verdict**: APPROVED

---

## High-level view

The core security fix — `loginType` enforcement — is implemented correctly. After password verification, `auth.js` compares `loginType` against `user.role` and returns HTTP 403 with a clear message before issuing a token. There is no code path that issues a token on a role mismatch.

`loginType` being required (HTTP 400 when absent) is a deliberate backward-compatibility break. Existing integrations or automated tests that POST to `/api/auth/login` without the field will start failing. Worth noting for anyone maintaining non-browser clients.

Frontend routing branches on `data.role` from the backend response, not on tab selection. `App.jsx`'s `<Protected role="...">` guard provides a second layer: navigating to the wrong dashboard with a mismatched token redirects rather than renders.

All six route files carry the existing `protect` + `facultyOnly` / `studentOnly` guards. No routes were left unguarded by this change. The `notices /public` endpoint intentionally allows any authenticated user so students can read faculty-posted notices.

---

<details>
<summary>Issues (2)</summary>

1. **`loginType` backward-compatibility break** — The `/api/auth/login` endpoint now returns HTTP 400 when `loginType` is absent. Any non-browser client, curl script, or automated test that omits the field will break. Document the new required field in the API README or add a server-side comment, and update any existing tests that call this endpoint.

2. **`STUDENT_PORTAL_URL` redirect** — When `REACT_APP_STUDENT_PORTAL_URL` is set to a non-empty value, a successful student login triggers `window.location.href = STUDENT_PORTAL_URL`, bypassing React Router. A misconfigured URL sends the student to the wrong location with no in-app error. The empty-string guard works for the default case; the risk is an ops misconfiguration. Consider validating the URL at startup or logging a warning when the env var is set.

</details>

---

<details>
<summary>Details</summary>

### `loginType` enforcement and the 403 path

The new block in `auth.js`:

```js
if (loginType !== "student" && loginType !== "faculty") {
  return res.status(400).json({ message: "Please select Student Login or Faculty Login." });
}
```

followed by:

```js
if (user.role !== loginType) {
  const actual = user.role === "faculty" ? "Faculty Login" : "Student Login";
  return res.status(403).json({
    message: `This account is not registered as a ${loginType}. Please use ${actual}.`,
  });
}
```

The token is issued only after both checks pass. The 400 on missing `loginType` closes the original bug but is a backward-compatibility break for callers that don't include the field.

### Route guard audit

All six routes were read end-to-end. None were changed in this diff; the audit confirms no guard was accidentally removed:

- `routes/dashboard.js`: `router.use(protect, facultyOnly)` — students blocked at the router level.
- `routes/tasks.js`: `/:id/file` uses `protect` only (any authenticated user can download a task PDF, which students need); all write routes are under `router.use(protect, facultyOnly)`.
- `routes/submissions.js`: `router.use(protect, facultyOnly)` — students cannot reach faculty grading routes.
- `routes/notices.js`: `/public` uses `protect` only; faculty-mutation routes are under `router.use(protect, facultyOnly)`.
- `routes/student.js`: `router.use(protect, studentOnly)` — faculty cannot call student endpoints.
- `routes/auth.js`: `/login` and `/register-faculty` are open; `/me` uses `protect`.

### `STUDENT_PORTAL_URL` redirect

`Login.jsx` checks `if (data.role === "student" && STUDENT_PORTAL_URL)` before calling `window.location.href`. An empty string is falsy, so the default configuration (no env var set) falls through correctly to `nav("/student")`. The risk is a non-empty but wrong URL in a misconfigured deployment — an ops concern rather than a code defect, but worth a startup-time log or validation.

### Verification evidence

The plan records `node --check server/routes/auth.js` (syntax OK) and `npm run build` on the client (`Compiled successfully`, 84.8 kB gzipped JS, 4.09 kB CSS). No live server test was run per the review instructions.

</details>

---

<details>
<summary>File map</summary>

| File | What changed |
|---|---|
| `server/routes/auth.js` | Added `loginType` param; HTTP 400 if absent/invalid, HTTP 403 if role mismatch before token issue |
| `client/src/auth.jsx` | `login()` signature extended to accept and forward `loginType` in request body |
| `client/src/pages/Login.jsx` | Replaced single form with two-tab layout (Student / Faculty); each tab has distinct input semantics; tab switch clears all state |
| `client/src/styles.css` | Appended `.login-tabs` CSS block (pill-style switcher using existing CSS variables) |

Routes, middleware, models, seed scripts, and MongoDB records: unchanged.

</details>
