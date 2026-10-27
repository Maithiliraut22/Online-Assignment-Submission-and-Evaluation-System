const express = require("express");
const Task = require("../models/Task");
const Submission = require("../models/Submission");
const { protect, facultyOnly } = require("../middleware/auth");
const { pdfPath } = require("../middleware/upload");
const { evaluateSubmission } = require("../utils/aiEvaluator");
const { LIST_LIMIT } = require("../utils/visibility");

const router = express.Router();
router.use(protect, facultyOnly);

// Faculty can only touch submissions of their own assignments.
const ownTask = (req, id) => Task.findOne({ _id: id, faculty: req.user._id });
async function ownSubmission(req) {
  const sub = await Submission.findById(req.params.id).populate("student", "name username email");
  if (!sub) return {};
  const task = await ownTask(req, sub.task);
  return task ? { sub, task } : {};
}

// GET /api/submissions?task=<id>  -> list + class statistics
router.get("/", async (req, res) => {
  const task = await ownTask(req, req.query.task);
  if (!task) return res.status(404).json({ message: "Assignment not found" });
  const subs = await Submission.find({ task: task._id })
    .select("-answerText -file.filename")
    .populate("student", "name username email")
    .sort({ submittedAt: -1 })
    .limit(LIST_LIMIT)
    .lean();
  const graded = subs.filter((s) => s.marks !== null);
  const marks = graded.map((s) => s.marks);
  res.json({
    task: { _id: task._id, title: task.title, maxMarks: task.maxMarks, dueDate: task.dueDate },
    stats: {
      total: subs.length,
      graded: graded.length,
      pending: subs.filter((s) => ["submitted", "evaluating"].includes(s.status)).length,
      late: subs.filter((s) => s.isLate).length,
      average: marks.length ? Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 10) / 10 : null,
      highest: marks.length ? Math.max(...marks) : null,
      lowest: marks.length ? Math.min(...marks) : null,
    },
    submissions: subs,
  });
});

// GET /api/submissions/:id  -> full detail including the answer text
router.get("/:id", async (req, res) => {
  const { sub } = await ownSubmission(req);
  if (!sub) return res.status(404).json({ message: "Submission not found" });
  const o = sub.toObject();
  if (o.file) delete o.file.filename;
  res.json(o);
});

// GET /api/submissions/:id/file -> the student's uploaded file
router.get("/:id/file", async (req, res) => {
  const { sub } = await ownSubmission(req);
  if (!sub?.file?.filename) return res.status(404).json({ message: "No file attached" });
  const isTxt = sub.file.filename.endsWith(".txt");
  res.setHeader("Content-Type", isTxt ? "text/plain; charset=utf-8" : "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(sub.file.originalName || "answer")}"`);
  res.sendFile(pdfPath(sub.file.filename), (err) => err && !res.headersSent && res.status(404).json({ message: "File missing on server" }));
});

// PUT /api/submissions/:id/marks  { marks, remark }  -> faculty override
router.put("/:id/marks", async (req, res) => {
  const { sub, task } = await ownSubmission(req);
  if (!sub) return res.status(404).json({ message: "Submission not found" });
  const marks = Number(req.body.marks);
  if (Number.isNaN(marks) || marks < 0 || marks > task.maxMarks) {
    return res.status(400).json({ message: `Marks must be between 0 and ${task.maxMarks}` });
  }
  sub.marks = marks;
  sub.marksSource = "faculty";
  sub.facultyRemark = String(req.body.remark || "").trim();
  if (sub.status !== "evaluated") sub.status = "evaluated";
  await sub.save();
  res.json({ marks: sub.marks, marksSource: sub.marksSource, facultyRemark: sub.facultyRemark, status: sub.status });
});

// POST /api/submissions/:id/reevaluate  -> run the AI again (never overwrites faculty-approved marks)
router.post("/:id/reevaluate", async (req, res) => {
  const { sub, task } = await ownSubmission(req);
  if (!sub) return res.status(404).json({ message: "Submission not found" });
  if (sub.marksSource === "faculty") {
    return res.status(409).json({ message: "Faculty-approved marks cannot be overwritten by re-evaluation. Clear the faculty mark first." });
  }
  sub.marksSource = null;
  sub.facultyRemark = "";
  await evaluateSubmission(sub, task);
  res.json(sub);
});

// POST /api/submissions/:id/release  -> faculty releases result so student can see marks
router.post("/:id/release", async (req, res) => {
  const { sub } = await ownSubmission(req);
  if (!sub) return res.status(404).json({ message: "Submission not found" });
  if (sub.marks === null) return res.status(400).json({ message: "Cannot release a submission that has not been graded yet." });
  sub.released = true;
  await sub.save();
  res.json({ released: sub.released, marks: sub.marks });
});

// POST /api/submissions/:id/unrelease  -> faculty retracts a released result
router.post("/:id/unrelease", async (req, res) => {
  const { sub } = await ownSubmission(req);
  if (!sub) return res.status(404).json({ message: "Submission not found" });
  sub.released = false;
  await sub.save();
  res.json({ released: sub.released });
});

// POST /api/submissions/release-all?task=<id>  -> release all graded submissions for an assignment at once
router.post("/release-all", async (req, res) => {
  const task = await ownTask(req, req.query.task);
  if (!task) return res.status(404).json({ message: "Assignment not found" });
  const result = await Submission.updateMany(
    { task: task._id, marks: { $ne: null }, released: false },
    { $set: { released: true } }
  );
  res.json({ released: result.modifiedCount });
});

// POST /api/submissions/evaluate-pending?task=<id>  -> grade everything not yet graded (e.g. when AI was switched off)
router.post("/evaluate-pending", async (req, res) => {
  const task = await ownTask(req, req.query.task);
  if (!task) return res.status(404).json({ message: "Assignment not found" });
  const pending = await Submission.find({ task: task._id, status: { $in: ["submitted", "manual", "failed"] } });
  for (const s of pending) await evaluateSubmission(s, task);
  res.json({ evaluated: pending.length });
});

module.exports = router;
