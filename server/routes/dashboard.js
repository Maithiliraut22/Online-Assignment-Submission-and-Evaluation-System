const express = require("express");
const Task = require("../models/Task");
const Notice = require("../models/Notice");
const Submission = require("../models/Submission");
const { protect, facultyOnly } = require("../middleware/auth");

const router = express.Router();
router.use(protect, facultyOnly);

// GET /api/dashboard  -> numbers and lists for the overview page
router.get("/", async (req, res) => {
  const f = req.user._id;
  const now = new Date();
  const ownTaskIds = await Task.find({ faculty: f }).select("_id").lean();
  const ids = ownTaskIds.map((t) => t._id);
  const [assignments, tests, notices, upcoming, activeReminders, recentNotices, overdue, recentSubmissions] = await Promise.all([
    Task.countDocuments({ faculty: f, type: "assignment" }),
    Task.countDocuments({ faculty: f, type: "test" }),
    Notice.countDocuments({ faculty: f }),
    Task.find({ faculty: f, dueDate: { $gte: now } }).sort({ dueDate: 1 }).limit(6),
    Task.countDocuments({ faculty: f, "reminder.enabled": true, "reminder.sentAt": null, dueDate: { $gte: now } }),
    Notice.find({ faculty: f }).sort({ pinned: -1, createdAt: -1 }).limit(4),
    Task.countDocuments({ faculty: f, dueDate: { $lt: now } }),
    Submission.find({ task: { $in: ids } })
      .select("-answerText -file.filename -ai.error")
      .populate("task", "title")
      .populate("student", "name username")
      .sort({ submittedAt: -1 })
      .limit(6)
      .lean(),
  ]);
  res.json({ counts: { assignments, tests, notices, activeReminders, overdue }, upcoming, recentNotices, recentSubmissions });
});

module.exports = router;
