# Code Review — Student Registration Feature

## Evidence

- Source files read: `server/models/User.js`, `server/routes/auth.js`, `client/src/pages/RegisterStudent.jsx`, `client/src/App.jsx`, `client/src/pages/Login.jsx`, `client/src/styles.css`, `client/src/auth.jsx`, `client/src/api.js`.
- Build evidence (from `REGISTRATION_SUMMARY.md` / prior `review.md`): `node --check server/routes/auth.js` passed; `npm run build` on client compiled successfully (84.8 kB gzipped JS, 4.09 kB CSS). No live server test was run.
- No prior review for this specific registration change existed; prior `review.json` covers only the separate student/faculty login tab change.

---

## 1. Security

### 1a. Role forced server-side — PASS
`auth.js` line 153: `role: "student"` is hardcoded in `User.create(...)`. `req.body` fields are extracted explicitly by name (`name`, `email`, `studentId`, `department`, `year`, `password`) and none of those destructured values includes `role`. No spread of `req.body` is used.

### 1b. Password hash never returned in 201 — PASS
The `register-student` 201 response is:
```js
return res.status(201).json({
  message: "Student account created successfully. You can now sign in.",
});
```
No token, no `publicUser()` call, no user object. The `password` field in the schema already has `select: false`, so even an accidental `.toObject()` would exclude it. Both layers confirmed.

### 1c. Duplicate checks run before User.create — PASS
`byEmail = await User.findOne({ email })` → 409 if found.  
`byStudentId = await User.findOne({ studentId })` → 409 if found.  
Both run before the `User.create()` call. A race-condition fallback handles `error.code === 11000` from the sparse index.

### 1d. Passwords stored as bcrypt hash — PASS
`User.js` pre-save hook: `this.password = await bcrypt.hash(this.password, 10)`. The hook runs for any `User.create()` that sets a password. `register-student` sends the plain-text password to `User.create()`, which triggers the hook before writing to MongoDB. No plain-text password is persisted.

---

## 2. Correctness

### 2a. Sparse unique index allows faculty docs without studentId — PASS
`userSchema.index({ studentId: 1 }, { unique: true, sparse: true })` in `User.js`. Faculty accounts have no `studentId` field (not set in `register-faculty` or the schema default), so they are excluded from the sparse index and do not trigger duplicate-key errors. Student accounts supply a `studentId`, so uniqueness is enforced for them.

### 2b. Duplicate email returns 409 — PASS
Explicit `findOne({ email })` check before creation returns `res.status(409)`. Race-condition fallback `error.code === 11000` also returns 409.

### 2c. Duplicate studentId returns 409 — PASS
Explicit `findOne({ studentId })` check before creation returns `res.status(409)`. The `error.code === 11000` fallback inspects `error.keyPattern?.studentId` to distinguish studentId vs email duplicates and returns a tailored 409 message in both cases.

### 2d. Password minimum 8 chars enforced server-side — PASS
`auth.js` line ~122: `if (password.length < 8)` returns 400 before `User.create()` is called. This is an application-level check; the schema `minlength: 6` is a fallback but would not independently enforce 8 chars. The explicit check is correct.

### 2e. Username set to email (uppercased by Mongoose) compatible with login — PASS
`User.create({ username: email, ... })`. The schema declares `username: { uppercase: true }`, so Mongoose stores it as `EMAIL@EXAMPLE.COM`. The existing login route in `auth.js` queries by `{ email: identifier.toLowerCase() }` when the identifier contains `@`, so student email login bypasses the username field entirely and uses the `email` field directly. Fully compatible.

### 2f. Year field not required by the schema — PASS (minor observation, not a blocker)
The schema defines `year: { type: String, trim: true, default: "" }` — no `required: true`. The route validates that `year` is non-empty before `User.create()`, so it behaves correctly. The schema permissiveness does not create a reachable failure path because the route enforces presence.

---

## 3. Frontend Validation

### 3a. All fields validated before API call — PASS
`validate()` in `RegisterStudent.jsx` checks: `name`, `email`, `studentId`, `department`, `year`, `password`, `confirmPassword`. If `Object.keys(fieldErrors).length > 0` the function sets errors and returns early without calling `api.post(...)`.

### 3b. Email format check — PASS
`!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())` — same regex as the backend. Both client and server enforce it.

### 3c. Password ≥ 8 chars — PASS
`form.password.length < 8` sets `next.password` error and blocks submission.

### 3d. Passwords match — PASS
`form.password !== form.confirmPassword` sets `next.confirmPassword` error and blocks submission.

### 3e. Errors shown inline, no alert() — PASS
Errors are rendered as `<p className="field-error" role="alert">` per field. API errors use `<div className="alert" role="alert">`. No `alert()` calls anywhere in the file.

---

## 4. Routing

### 4a. /register-student route in App.jsx — PASS
`<Route path="/register-student" element={<RegisterStudent />} />` is present in `App.jsx` between the `/register-faculty` route and the `/faculty` protected route.

### 4b. Login.jsx student tab has the Register link — PASS
```jsx
{tab === "student" && (
  <p className="muted center" style={{ marginTop: 18 }}>
    New student?{" "}
    <Link to="/register-student">Register as Student</Link>
  </p>
)}
```
Link is shown exclusively under the student tab.

### 4c. Already-logged-in users redirected away from registration page — PASS
`RegisterStudent.jsx` reads `{ user, loading }` from `useAuth()`. After loading completes, if `user` is set, `nav(homeFor(user), { replace: true })` is called and the component returns `null`. `homeFor` maps `faculty → /faculty`, any other role → `/student`.

---

## 5. Preservation

### 5a. No existing routes removed — PASS
`/register-faculty`, `/login`, and `/me` remain unchanged in `auth.js`. All faculty protected routes in `App.jsx` are present. The diff in `App.jsx` only adds the `RegisterStudent` import and `<Route>`.

### 5b. No seed scripts run, no MongoDB records deleted or overwritten — PASS
The implementation uses only `User.create()` (insert only). No `updateMany`, `deleteMany`, `insertMany`, or seed invocations exist in the changed files. Confirmed in `REGISTRATION_SUMMARY.md` section 6.

---

## 6. Accessibility

### 6a. Every input has a matching label htmlFor — PASS
| Input id | Label htmlFor |
|---|---|
| `reg-name` | `reg-name` |
| `reg-email` | `reg-email` |
| `reg-studentid` | `reg-studentid` |
| `reg-dept` | `reg-dept` |
| `reg-year` | `reg-year` |
| `reg-password` | `reg-password` |
| `reg-confirm` | `reg-confirm` |

All seven inputs have matching `htmlFor`/`id` pairs.

### 6b. Error elements have role=alert — PASS
All inline field errors: `<p ... role="alert">`. API error div: `<div className="alert" role="alert">`.

### 6c. Password toggle buttons have aria-label — PASS
Password toggle: `aria-label={showPw ? "Hide password" : "Show password"}`.  
Confirm password toggle: `aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}`.

---

## Summary

All six review criteria pass. No blockers were found. The implementation is correct, secure, and meets every stated requirement. The build compiled cleanly per the coder's recorded evidence.
