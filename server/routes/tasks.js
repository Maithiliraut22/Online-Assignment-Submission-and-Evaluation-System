const express = require("express");
const Task = require("../models/Task");
const Submission = require("../models/Submission");
const { protect, facultyOnly } = require("../middleware/auth");
const { singlePdf, looksLikePdf, removeFile, pdfPath } = require("../middleware/upload");
const { sendReminderEmail, notifyStudentsOfTask } = require("../utils/mailer");
const { LIST_LIMIT, studentCanSeeTask } = require("../utils/visibility");

const router = express.Router();

// ---- Logged-in faculty owner, or a student who is allowed to see the assignment ----
router.get("/:id/file", protect, async (req, res) => {
  const task = await Task.findById(req.params.id).select("pdf faculty classGroup");
  if (!task?.pdf?.filename) return res.status(404).json({ message: "No PDF attached" });
  const isOwner = String(task.faculty) === String(req.user._id);
  const isStudent = req.user.role === "student" && studentCanSeeTask(req.user, task);
  if (!isOwner && !isStudent) return res.status(403).json({ message: "Not allowed" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(task.pdf.originalName || "assignment.pdf")}"`);
  res.sendFile(pdfPath(task.pdf.filename), (err) => {
    if (err && !res.headersSent) res.status(404).json({ message: "File missing on server" });
  });
});

// ---- Everything below is faculty only ----
router.use(protect, facultyOnly);

const bool = (v) => v === true || v === "true" || v === "on" || v === "1";
const num = (v, fallback = 0) => (v === undefined || v === "" || Number.isNaN(Number(v)) ? fallback : Number(v));
const date = (v, label) => {
  const d = new Date(v);
  if (!v || Number.isNaN(d.getTime())) throw new Error(`${label} is required and must be a valid date`);
  return d;
};

// Turns the multipart form fields into a clean object. Assignment and test use different fields.
function readFields(body, type) {
  const f = {
    title: body.title,
    subject: body.subject,
    classGroup: body.classGroup || "",
    description: body.description || "",
    maxMarks: num(body.maxMarks, 100),
    reminder: { enabled: bool(body.reminderEnabled), offsetMinutes: num(body.reminderOffset, 1440) },
  };
  if (type === "test") {
    Object.assign(f, {
      testType: body.testType || "Unit Test",
      mode: body.mode || "Online",
      venue: body.venue || "",
      startTime: date(body.startTime, "Test start time"),
      endTime: date(body.endTime, "Test end time"),
      durationMinutes: num(body.durationMinutes),
      passingMarks: num(body.passingMarks),
      numberOfQuestions: num(body.numberOfQuestions),
      negativeMarking: bool(body.negativeMarking),
      attemptsAllowed: Math.max(1, num(body.attemptsAllowed, 1)),
    });
  } else {
    Object.assign(f, {
      dueDate: date(body.dueDate, "Due date"),
      allowLateSubmission: bool(body.allowLateSubmission),
      evaluation: {
        autoEvaluate: body.autoEvaluate === undefined ? true : bool(body.autoEvaluate),
        modelAnswer: body.modelAnswer || "",
        keywords: String(body.keywords || "").split(",").map((k) => k.trim()).filter(Boolean),
      },
    });
  }
  return f;
}

// GET /api/tasks?type=assignment|test
router.get("/", async (req, res) => {
  const filter = { faculty: req.user._id };
  if (req.query.type) filter.type = req.query.type;
  res.json(await Task.find(filter).sort({ createdAt: -1 }).limit(LIST_LIMIT));
});

// POST /api/tasks   (multipart/form-data; field "pdf" is optional, assignments only)
router.post("/", singlePdf, async (req, res) => {
  const uploaded = req.file;
  try {
    const type = req.body.type;
    if (!["assignment", "test"].includes(type)) throw new Error("type must be assignment or test");

    const data = { ...readFields(req.body, type), type, faculty: req.user._id, notifyStudents: bool(req.body.notifyStudents) };

    if (uploaded) {
      if (type !== "assignment") throw new Error("PDF upload is only for assignments");
      if (!looksLikePdf(uploaded.path)) throw new Error("That file is not a valid PDF");
      data.pdf = { originalName: uploaded.originalname, filename: uploaded.filename, size: uploaded.size };
    }

    const task = await Task.create(data);

    if (task.notifyStudents) {
      notifyStudentsOfTask(task, req.user)
        .then(async (n) => {
          task.studentsNotifiedAt = new Date();
          await task.save();
          console.log(`Students notified (${n}) about "${task.title}"`);
        })
        .catch((e) => console.error("Student notification failed:", e.message));
    }
    res.status(201).json(task);
  } catch (err) {
    if (uploaded) removeFile(uploaded.filename);
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/tasks/:id   (multipart/form-data; send "pdf" to replace, removePdf=true to delete)
router.put("/:id", singlePdf, async (req, res) => {
  const uploaded = req.file;
  try {
    const task = await Task.findOne({ _id: req.params.id, faculty: req.user._id });
    if (!task) throw new Error("Task not found");

    const { reminder, ...fields } = readFields(req.body, task.type); // type itself can never be changed
    Object.assign(task, fields);
    // Set reminder fields one by one so remindAt / sentAt are not wiped
    task.reminder.enabled = reminder.enabled;
    task.reminder.offsetMinutes = reminder.offsetMinutes;
    if (task.type === "test") task.set("pdf", undefined);

    let oldFile = null;
    if (uploaded) {
      if (task.type !== "assignment") throw new Error("PDF upload is only for assignments");
      if (!looksLikePdf(uploaded.path)) throw new Error("That file is not a valid PDF");
      oldFile = task.pdf?.filename;
      task.pdf = { originalName: uploaded.originalname, filename: uploaded.filename, size: uploaded.size };
    } else if (bool(req.body.removePdf)) {
      oldFile = task.pdf?.filename;
      task.set("pdf", undefined);
    }

    await task.save();
    removeFile(oldFile); // only after the new data is safely saved
    res.json(task);
  } catch (err) {
    if (uploaded) removeFile(uploaded.filename);
    res.status(err.message === "Task not found" ? 404 : 400).json({ message: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, faculty: req.user._id });
  if (!task) return res.status(404).json({ message: "Task not found" });
  const subs = await Submission.find({ task: task._id }).select("file.filename");
  await Submission.deleteMany({ task: task._id });
  subs.forEach((s) => removeFile(s.file?.filename));
  removeFile(task.pdf?.filename);
  await task.deleteOne();
  res.json({ message: "Deleted" });
});

// PUT /api/tasks/:id/reminder  { enabled, offsetMinutes }
router.put("/:id/reminder", async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, faculty: req.user._id });
  if (!task) return res.status(404).json({ message: "Task not found" });
  task.reminder.enabled = !!req.body.enabled;
  if (req.body.offsetMinutes) task.reminder.offsetMinutes = Number(req.body.offsetMinutes);
  await task.save();
  res.json(task);
});

// POST /api/tasks/:id/reminder/test  -> sends the email right now
router.post("/:id/reminder/test", async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, faculty: req.user._id });
  if (!task) return res.status(404).json({ message: "Task not found" });
  try {
    const mode = await sendReminderEmail(req.user, task, true);
    res.json({ message: mode === "sent" ? `Test email sent to ${req.user.email}` : "SMTP not configured - email printed in server console" });
  } catch (err) {
    res.status(500).json({ message: `Email failed: ${err.message}` });
  }
});

module.exports = router;
