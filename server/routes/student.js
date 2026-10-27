const express = require("express");
const Task = require("../models/Task");
const Submission = require("../models/Submission");
const { protect, studentOnly } = require("../middleware/auth");
const { singleAnswer, removeFile } = require("../middleware/upload");
const { extractText } = require("../utils/pdfText");
const { evaluateSubmission } = require("../utils/aiEvaluator");
const { LIST_LIMIT, studentCanSeeTask } = require("../utils/visibility");
const { studentTaskFilter, studentNoticeAudienceFilter } = require("../utils/studentScope");

const router = express.Router();
router.use(protect, studentOnly);

// GET /api/student/tasks?type=assignment|test  -> what students see (no reminder or file-path internals)
router.get("/tasks", async (req, res) => {
  // Push classGroup scope into MongoDB so LIST_LIMIT is not exhausted by invisible records.
  const scopeFilter = studentTaskFilter(req.user);
  const filter = { ...scopeFilter };
  if (req.query.type) filter.type = req.query.type;

  // Sort so the most-relevant records come first:
  //   assignments -> soonest due date first
  //   tests       -> soonest start time first
  //   mixed / unknown -> newest first as fallback
  let sortOrder;
  const qType = req.query.type;
  if (qType === "assignment") sortOrder = { dueDate: 1 };
  else if (qType === "test") sortOrder = { startTime: 1 };
  else sortOrder = { createdAt: -1 };

  const tasks = await Task.find(filter)
    .select("-reminder -notifyStudents -studentsNotifiedAt -evaluation") // the model answer must never reach students
    .populate("faculty", "name department")
    .sort(sortOrder)
    .limit(LIST_LIMIT)
    .lean();

  // Secondary JS filter keeps backward-compat for any edge cases studentTaskFilter misses.
  const visible = tasks.filter((t) => studentCanSeeTask(req.user, t));
  visible.forEach((t) => {
    t.pdf = t.pdf?.filename ? { originalName: t.pdf.originalName, size: t.pdf.size } : null; // hide disk name
  });
  res.json(visible);
});

// GET /api/student/submissions -> my submissions with marks and AI feedback
// Marks and feedback are only visible after faculty releases the result.
router.get("/submissions", async (req, res) => {
  const subs = await Submission.find({ student: req.user._id })
    .select("-answerText -file.filename -ai.error")
    .populate("task", "title subject maxMarks dueDate")
    .sort({ submittedAt: -1 })
    .limit(LIST_LIMIT)
    .lean();

  // Mask unreleased marks so students cannot see results before faculty publishes them.
  const sanitized = subs.map((s) => {
    if (!s.released) {
      return {
        ...s,
        marks: null,
        marksSource: null,
        facultyRemark: "",
        ai: {
          feedback: "",
          strengths: [],
          improvements: [],
          breakdown: [],
          method: s.ai?.method ?? null,
          evaluatedAt: s.ai?.evaluatedAt ?? null,
        },
      };
    }
    return s;
  });

  res.json(sanitized);
});

// POST /api/student/submissions  (multipart: taskId, answerText and/or file)
router.post("/submissions", singleAnswer, async (req, res) => {
  const uploaded = req.file;
  try {
    const task = await Task.findOne({ _id: req.body.taskId, type: "assignment" });
    if (!task) throw new Error("Assignment not found");
    if (!studentCanSeeTask(req.user, task)) throw new Error("Assignment not found");

    const now = new Date();
    const late = now > task.dueDate;
    if (late && !task.allowLateSubmission) throw new Error("The deadline has passed and late submissions are not allowed");

    let text = String(req.body.answerText || "").trim();
    let file;
    if (uploaded) {
      file = { originalName: uploaded.originalname, filename: uploaded.filename, size: uploaded.size };
      const fromFile = await extractText(uploaded.path);
      text = [text, fromFile].filter(Boolean).join("\n\n");
    }
    if (!text) throw new Error("Type your answer or upload a PDF/TXT file with readable text");

    let sub = await Submission.findOne({ task: task._id, student: req.user._id });
    const oldFile = sub?.file?.filename;
    if (sub && sub.marksSource === "faculty") throw new Error("This submission has already been graded by your faculty");
    if (!sub) sub = new Submission({ task: task._id, student: req.user._id });
    Object.assign(sub, {
      answerText: text, file, submittedAt: now, isLate: late,
      status: task.evaluation?.autoEvaluate === false ? "manual" : "submitted",
      marks: null, marksSource: null, ai: {},
      facultyRemark: "", released: false,
    });
    await sub.save();
    if (oldFile && oldFile !== file?.filename) removeFile(oldFile);

    // Grade in the background; the student page refreshes until marks appear.
    if (sub.status === "submitted") {
      evaluateSubmission(sub, task).catch((e) => console.error("Evaluation failed:", e.message));
    }
    res.status(201).json({ _id: sub._id, status: sub.status, message: "Submitted. Your answer is being evaluated." });
  } catch (err) {
    if (uploaded) removeFile(uploaded.filename);
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
