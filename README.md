<<<<<<< HEAD
# Faculty Dashboard – Online Assignment Submission & Evaluation System

MERN (MongoDB, Express, React, Node) faculty module. It sits beside your student dashboard; the **username decides which dashboard opens**.

## Username rule

| Who     | Username pattern            | Example            | Opens             |
|---------|-----------------------------|--------------------|-------------------|
| Faculty | `FAC` + 4 digits            | `FAC1001`          | Faculty dashboard |
| Student | anything else (roll number) | `2023CS045`        | Student dashboard |

The rule lives in one place per side: `server/utils/usernamePattern.js` and `client/src/api.js`. The server also derives each user's `role` from the username, so role and username can never disagree.

## Features

- Faculty-only login (JWT, bcrypt-hashed passwords)
- Overview with counts, upcoming deadlines and latest notices
- Assignments and Tests: create, edit, delete, search, filter, marks, duration (tests)
- Notice Board: categories, audience, pin, optional expiry
- Email reminders: choose 1 hour to 1 week before the due date; sent once by a scheduler that runs every minute; "Send test email" button

## Run it

Requirements: Node 18+, MongoDB running locally (or an Atlas URI).

```bash
# 1. Backend
cd server
npm install
cp .env.example .env        # (Windows: copy .env.example .env) then edit .env (MONGO_URI, JWT_SECRET, SMTP_*)
npm run seed                # creates FAC1001 and FAC1002
npm run dev                 # http://localhost:5001

# 2. Frontend (new terminal)
cd client
npm install
npm start                   # http://localhost:3001
```

## Starting accounts (created automatically when the server starts, or with `npm run seed`)

| Role | Email | ID | Password | Opens |
|------|-------|----|----------|-------|
| Faculty | maithiliraut094@gmail.com | FAC1001 | Faculty@123 | /faculty dashboard |
| Student | maithiliraut2204@gmail.com | STU2204 | Student@123 | /student dashboard |

One login page serves both. Sign in with the email or the ID; the account's role decides which dashboard opens.
`npm run seed` also resets these two passwords to the values above. Change them in a real deployment.

## Email setup (Gmail)

1. Turn on 2-Step Verification for the sending Google account.
2. Create an **App password** (Google Account > Security > App passwords).
3. Put it in `server/.env` as `SMTP_PASS`, and your address as `SMTP_USER`.

If SMTP is not configured the server just prints the email to the console, so you can still demo the flow.

## Joining it with your student project

1. **Users:** if your student app already has a User model, add `role`, `email`, `department` and the username-to-role rule from `server/models/User.js`. Use one login endpoint (`/api/auth/login`); it returns `role` and `redirectTo`.
2. **Student side:** the student dashboard can show notices from `GET /api/notices/public` (any logged-in user).
3. **Tasks:** `Task` documents (assignments and tests) are what students should list and submit against. Add a `Submission` model with `task`, `student`, `file`, `marks` when you build evaluation.
4. Set `STUDENT_PORTAL_URL` (server) and `REACT_APP_STUDENT_PORTAL_URL` (client/.env) to your student app's address.

## API

| Method | Route | Purpose |
|--------|-------|---------|
| POST | `/api/auth/login` | Login for both roles |
| GET | `/api/auth/me` | Current user |
| GET | `/api/dashboard` | Overview data |
| GET/POST | `/api/tasks` | List (`?type=assignment\|test`) / create |
| PUT/DELETE | `/api/tasks/:id` | Edit / delete |
| PUT | `/api/tasks/:id/reminder` | Turn reminder on/off, set offset |
| POST | `/api/tasks/:id/reminder/test` | Send test email now |
| GET/POST/PUT/DELETE | `/api/notices` | Faculty notice CRUD |
| GET | `/api/notices/public` | Active notices for students |

## Updates (assignment and test forms, PDF upload, SMTP)

- **Assignment form:** title, subject, class, PDF upload (PDF only, max 10 MB, real file content is checked), instructions, due date, marks, late-submission option.
- **Test form:** test type, mode (online/offline), venue or link, **start and end date-time**, duration, total and passing marks, number of questions, negative marking, attempts, instructions.
- **PDFs** are stored in `server/uploads/` under random names and are served only to logged-in users through `GET /api/tasks/:id/file`.
- **SMTP emails** (Nodemailer): reminder to the faculty member before the due date or test start; optional email to all students when an assignment, test or notice is created (the assignment PDF is attached). Students are users with `role: "student"` and an `email` in the `users` collection.
- After pulling this update run `npm install` in `server` (new package: multer).

## AI evaluation of submissions (new)

Flow: student submits an answer -> AI grades it in the background -> marks appear in the student's **My Submissions** and in the faculty **Submissions** page.

- **Faculty** sets the *model answer* and *key concepts* in the assignment form (hidden from students; never sent by `/api/student/tasks`).
- **Student** (`/student` > Assignments > Submit): types an answer and/or uploads a PDF or TXT. One submission per assignment; resubmitting before the deadline replaces it (not after faculty has graded it).
- **AI grader** (`server/utils/aiEvaluator.js`): with `ANTHROPIC_API_KEY` set in `.env` it uses Claude. Without a key (or if the call fails) it uses a built-in scorer: keyword coverage 50%, similarity to the model answer 35%, completeness 15%.
- **Faculty** (`/faculty/submissions`): per-assignment table with class stats, the AI breakdown and feedback, and an override box. Faculty marks are never overwritten by a later AI run unless you press *Re-run AI*.

### Sample dataset

```bash
cd server
npm install              # adds pdf-parse
npm run seed:sample      # 8 students, 3 assignments, 16 graded submissions
npm run seed:sample:reset  # remove the sample data and load it again
```

Sample students `STU2301` to `STU2308`, password `Student@123`. Faculty `FAC1001` / `Faculty@123` sees all of it under **Submissions**.

### New API

| Method | Route | Who | Purpose |
|--------|-------|-----|---------|
| POST | `/api/student/submissions` | student | Submit answer (`taskId`, `answerText`, `file`) |
| GET | `/api/student/submissions` | student | My submissions with marks and feedback |
| GET | `/api/submissions?task=ID` | faculty | Submissions plus class statistics |
| GET | `/api/submissions/:id` | faculty | Full detail with answer text |
| PUT | `/api/submissions/:id/marks` | faculty | Override marks `{marks, remark}` |
| POST | `/api/submissions/:id/reevaluate` | faculty | Run the AI again |
| POST | `/api/submissions/evaluate-pending?task=ID` | faculty | Grade everything not yet graded |
=======
# Online-Assignment-Submission-and-Evaluation-System
MERN Stack project for online assignment submission and evaluation
>>>>>>> origin/main
