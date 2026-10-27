# Student Registration Feature — Implementation Summary

## 1. Files Changed or Created

### server/models/User.js (modified)
Added two new optional fields to `userSchema` after the `department` field:
- `studentId`: `{ type: String, trim: true }` — no default, so faculty documents have no `studentId` key and do not conflict with the sparse unique index.
- `year`: `{ type: String, trim: true, default: "" }` — stores year of study, no uniqueness constraint.

Added a sparse unique index just before `module.exports`:
```js
userSchema.index({ studentId: 1 }, { unique: true, sparse: true });
```
This ensures student IDs are unique across student accounts while faculty accounts (which have no `studentId` field) are not indexed and do not trigger duplicate-key errors.

No existing fields, the pre-save bcrypt hook, or the `matchPassword` method were altered.

---

### server/routes/auth.js (modified)
Added `POST /api/auth/register-student` between the `/register-faculty` and `/login` routes.

Key behaviours:
- Extracts and trims: `name`, `email`, `studentId`, `department`, `year`, `password` from `req.body`.
- Returns HTTP 400 if any field is missing or invalid (email format, password < 8 chars).
- Checks for duplicate email (HTTP 409) and duplicate studentId (HTTP 409) before creation.
- Calls `User.create(...)` with `role: "student"` hardcoded — never from `req.body`.
- Password is stored as a bcrypt hash by the existing pre-save hook.
- On success returns HTTP 201 with `{ message }` only — no token, no password hash.
- Handles MongoDB duplicate-key errors (code 11000) as a fallback safety net.

---

### client/src/pages/RegisterStudent.jsx (created)
New page component following the same full-page layout as `RegisterFaculty.jsx`:
- Left `.login-hero` panel with student-oriented content.
- Right `.login-panel` with a registration form.
- Form fields: Full name, Email, Student ID, Department, Year of study, Password (with show/hide toggle), Confirm password (with show/hide toggle).
- Client-side validation on submit: all required, email format, password >= 8 chars, passwords match.
- Inline `<p className="field-error" role="alert">` errors per field; `aria-describedby` links each input to its error.
- API call: `api.post("/auth/register-student", payload)`.
- On 201 response: replaces the form with a `.register-success` success card (no auto-login, no token storage).
- On API error: shows the server's `message` in `.alert` with `role="alert"`.
- Already-logged-in users are redirected to `homeFor(user)`.

---

### client/src/App.jsx (modified)
- Added `import RegisterStudent from "./pages/RegisterStudent.jsx";` after the `RegisterFaculty` import.
- Added `<Route path="/register-student" element={<RegisterStudent />} />` after the `/register-faculty` route.

---

### client/src/pages/Login.jsx (modified)
Replaced the static student tab paragraph:
```
Students can sign in using their existing registered email.
```
With a registration link:
```
New student? Register as Student  (links to /register-student)
```
`Link` was already imported from `react-router-dom` — no new imports needed.

---

### client/src/styles.css (modified)
Appended three new CSS rule blocks at the end of the file:
- `.register-success` — centered layout, internal padding.
- `.register-success-icon` — circular green checkmark badge.
- `.register-success h2` and `.register-success p` — spacing and muted colour for the confirmation text.

No existing styles were modified.

---

## 2. How to Test Student Registration End-to-End Locally

1. Start the backend:
   ```
   cd server
   npm start   # or: node server.js
   ```
2. Start the frontend:
   ```
   cd client
   npm start
   ```
3. Open `http://localhost:3000` in a browser.
4. Click **Student Login** tab on the login page.
5. Click **Register as Student** link at the bottom.
6. Fill in all fields:
   - Full name: e.g. `Riya Sharma`
   - Email: e.g. `riya@college.edu`
   - Student ID: e.g. `STU2024001`
   - Department: e.g. `Computer Science`
   - Year of study: e.g. `2`
   - Password: e.g. `secure123`
   - Confirm password: `secure123`
7. Click **Create account**.
8. **Expected:** form is replaced by the success card — "Registration successful! You can now sign in."
9. Server log should show a `201` response with no token or password in the body.

---

## 3. How to Test Duplicate Email Rejection

1. Register successfully once with `email@college.edu`.
2. Go to `/register-student` again and fill the form with the same email but a different Student ID.
3. Click **Create account**.
4. **Expected:** the server returns HTTP 409 and the UI shows the `.alert` message: "An account with this email already exists. Please sign in."

---

## 4. How to Test Duplicate Student ID Rejection

1. Register successfully once with Student ID `STU2024001`.
2. Go to `/register-student` again and use a **different** email but the **same** Student ID `STU2024001`.
3. Click **Create account**.
4. **Expected:** the server returns HTTP 409 and the UI shows: "An account with this Student ID already exists."

---

## 5. How to Test That a Registered Student Can Log In and Reach /student

1. After a successful registration (section 2 above), click **Go to Login** on the success card (or navigate to `/login`).
2. The **Student Login** tab should be selected by default.
3. Enter the registered email and password.
4. Click **Sign in**.
5. **Expected:** redirected to `/student` (the student dashboard). Faculty dashboard (`/faculty`) is never shown for a student account.

---

## 6. Confirmation That No Existing MongoDB Records Were Modified

- The implementation adds two fields (`studentId`, `year`) to the Mongoose schema with `trim` and optional `default` — Mongoose schema changes do not alter existing documents in MongoDB.
- The new route only calls `User.create(...)`. No `updateMany`, `updateOne`, `deleteMany`, `deleteOne`, `insertMany`, seed scripts, or migration scripts were used.
- All existing faculty accounts, student accounts, assignments, submissions, tests, notices, and reminders remain completely untouched.

---

## 7. Password Minimum Length

| Context | Minimum |
|---|---|
| Faculty registration (`/register-faculty`) | 6 characters |
| Student login / faculty login | 6 characters (schema `minlength`) |
| **Student registration (`/register-student`)** | **8 characters** |

The student registration route enforces its own >= 8 character minimum both on the server (explicit check before `User.create`) and on the client (client-side validation before the API call). This is stricter than the schema-level `minlength: 6` but does not affect existing accounts or other routes.
