# Separate Student and Faculty Login — Implementation Summary

---

## 1. Root Cause of the Original Bug

Before these changes, `POST /api/auth/login` only checked that the supplied
identifier matched a database record and that the password was correct. It never
inspected whether the caller intended to log in as a student or as a faculty
member. The frontend had a single combined form that sent credentials the same
way regardless of who was signing in.

As a result, a student submitting their credentials was authenticated as
whatever role was stored in their account document — but the **frontend
redirected based solely on which button the user clicked**, not on the role the
backend returned. If a student happened to submit via the "Faculty Login" path
(or there was no tab distinction at all), they could land on `/faculty`. The
backend was issuing a valid JWT for the account without any role check, so the
Protected route guard in `App.jsx` also let them through because the token
claimed the correct role for their account, not the role matching the form they
submitted.

The fix has two complementary layers:
- **Backend** now requires a `loginType` field and explicitly rejects the login
  with HTTP 403 if the account's stored role does not match.
- **Frontend** now routes post-login navigation from `data.role` in the backend
  response, not from the tab the user clicked. The tab only controls which
  inputs are shown and which `loginType` value is sent.

---

## 2. Files Changed

### `server/routes/auth.js`
Added a `loginType` parameter to the `POST /login` handler. The handler now
returns HTTP 400 if `loginType` is absent or not one of `"student"` or
`"faculty"`, and HTTP 403 with a descriptive message if the authenticated
account's `role` does not match `loginType`. The JWT is issued only after both
checks pass. No other logic in the file was changed.

### `client/src/auth.jsx`
Updated the `login()` function signature from `login(identifier, password)` to
`login(identifier, password, loginType)`. The new `loginType` argument is
forwarded in the POST body alongside `username` and `password`. No other
changes were made to the auth context.

### `client/src/pages/Login.jsx`
Replaced the single combined login form with a two-tab layout. The **Student
Login** tab shows an email address field (HTML `type="email"`); the **Faculty
Login** tab shows an email-or-Faculty-ID field (HTML `type="text"`) plus a
contextual hint. Both tabs share the password field with a show/hide toggle.
Switching tabs clears all input and error state so nothing bleeds across tabs.
On submit, `login(value, password, tab)` is called and the redirect destination
is taken from `data.role` in the backend response, not from the selected tab.

### `client/src/styles.css`
Appended a `.login-tabs` CSS block (approximately 30 lines) that styles the
pill-style tab switcher. It uses only pre-existing CSS custom properties
(`--primary`, `--muted`, `--shadow`) and introduces no new variables. No
existing rules were modified.

---

## 3. How to Manually Test Student Login (End-to-End)

1. Start the backend (`cd server && npm run dev` or equivalent) and the frontend
   (`cd client && npm start`).
2. Open `http://localhost:3000` (or whatever port the React dev server uses).
   You will be redirected to `/login`.
3. The **Student Login** tab is selected by default. If not, click the
   **Student Login** button in the pill switcher at the top of the form.
4. In the **Email address** field, enter the email address of an existing
   student account stored in MongoDB (the exact address that was used when
   the student account was created).
5. In the **Password** field, enter that student account's password. Use the
   **Show** button next to the field to reveal the password if needed.
6. Click **Sign in**.
7. **Expected result:** The page navigates to `/student` and the student
   dashboard loads, showing data belonging to that student's account. No faculty
   content is visible.

---

## 4. How to Manually Test Faculty Login (End-to-End)

1. Open `http://localhost:3000`. You will land on `/login`.
2. Click the **Faculty Login** tab in the pill switcher.
3. In the **Email or Faculty ID** field, enter the faculty member's registered
   email address **or** their Faculty ID (e.g. `FAC1001`).
4. In the **Password** field, enter that faculty account's password.
5. Click **Sign in**.
6. **Expected result:** The page navigates to `/faculty` and the faculty
   dashboard loads with that faculty member's assignments, submissions, notices,
   and reminders. No student-only content is visible.

Faculty members who do not yet have an account can self-register via the
**Register here** link shown below the Sign in button when the Faculty Login tab
is active.

---

## 5. How to Test the Role-Mismatch Error

This test confirms that a student credential entered in the **Faculty Login**
tab is rejected, and vice versa.

**Student email in the Faculty tab:**

1. Open `/login` and click the **Faculty Login** tab.
2. In the **Email or Faculty ID** field, enter the email address of a known
   student account.
3. In the **Password** field, enter that student's correct password.
4. Click **Sign in**.
5. **Expected result:** No redirect occurs. A red alert banner appears below
   the password field with the message:
   > "This account is not registered as a faculty. Please use Student Login."

**Faculty email in the Student tab:**

1. Open `/login` and ensure the **Student Login** tab is active.
2. In the **Email address** field, enter the email address of a known faculty
   account.
3. In the **Password** field, enter that faculty member's correct password.
4. Click **Sign in**.
5. **Expected result:** A red alert banner appears with the message:
   > "This account is not registered as a student. Please use Faculty Login."

In both cases the JWT is never issued and no dashboard is opened.

---

## 6. How an Administrator Can Register a New Student Account

No seed scripts are needed. Use one of the following approaches:

### Option A — `POST /api/auth/register` (if exposed)

Check whether the backend exposes a registration endpoint for students. If
`server/routes/auth.js` or another route file contains
`router.post("/register-student", ...)`, POST to it with:

```json
{
  "name": "Full Name",
  "email": "student@example.com",
  "password": "ChooseASecurePassword",
  "role": "student",
  "department": "Computer Science"
}
```

Confirm the response returns HTTP 201 before attempting to log in.

### Option B — MongoDB Compass (GUI, recommended for non-technical admins)

1. Open **MongoDB Compass** and connect to the same URI used in `.env`
   (`MONGO_URI`).
2. Navigate to the database and open the **users** collection.
3. Click **Add Data → Insert Document** and provide a document that matches the
   existing user schema. Required fields (inspect an existing student document to
   confirm the exact field names):

   ```json
   {
     "name": "Student Full Name",
     "email": "student@example.com",
     "username": "student@example.com",
     "password": "<bcrypt hash of the password>",
     "role": "student",
     "department": "Computer Science",
     "createdAt": { "$date": "2025-01-01T00:00:00.000Z" }
   }
   ```

   **Important:** The `password` field must be a bcrypt hash, not plain text.
   Generate it with:
   ```js
   // Node.js one-liner:
   node -e "const b=require('bcryptjs');b.hash('PlainTextPassword',10).then(h=>console.log(h))"
   ```

### Option C — `mongosh` (command-line)

```js
use faculty_dashboard   // replace with the actual database name from MONGO_URI

db.users.insertOne({
  name: "Student Full Name",
  email: "student@example.com",
  username: "student@example.com",
  // Generate the hash first (see Option B above), then paste it here:
  password: "$2b$10$...",
  role: "student",
  department: "Computer Science",
  createdAt: new Date()
})
```

After inserting, verify the document was created cleanly:

```js
db.users.findOne({ email: "student@example.com" })
```

Then test login using that email and the plain-text password you hashed.

---

## 7. Confirmation: No Data Was Modified

- **No MongoDB records were deleted or overwritten.** The implementation changes
  only application code. No destructive database operations were performed.
- **No seed scripts were run.** `seed.js`, `seedSample.js`, and any other
  sample-data scripts were not executed.
- **No passwords were changed.** Existing user documents in the `users`
  collection remain exactly as they were before these changes.
- **No fake or dummy accounts were inserted.** All existing real student and
  faculty records are intact and unmodified.

The verification run recorded in the plan confirms: `node --check
server/routes/auth.js` passed (syntax OK) and `npm run build` on the client
compiled successfully (`Compiled successfully`, 84.8 kB gzipped JS, 4.09 kB
CSS). No live database connection was made during the implementation step.
