const express = require("express");
const Notice = require("../models/Notice");
const { protect, facultyOnly } = require("../middleware/auth");
const { notifyStudentsOfNotice } = require("../utils/mailer");
const { LIST_LIMIT, studentCanSeeNotice } = require("../utils/visibility");
const { studentNoticeAudienceFilter } = require("../utils/studentScope");

const router = express.Router();

// Students read active notices intended for them (used by the student dashboard).
router.get("/public", protect, async (req, res) => {
  const now = new Date();

  // Base filter: exclude expired notices.
  const baseFilter = { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] };

  // For students: also push audience scope into MongoDB so LIST_LIMIT is not wasted
  // on notices targeted at other classes. Faculty (e.g. previewing) see everything.
  const filter =
    req.user.role === "student"
      ? { $and: [baseFilter, studentNoticeAudienceFilter(req.user)] }
      : baseFilter;

  const notices = await Notice.find(filter)
    .populate("faculty", "name department")
    .sort({ pinned: -1, createdAt: -1 })
    .limit(LIST_LIMIT);

  // JS post-filter as safety net for any edge cases the DB filter misses.
  const visible =
    req.user.role === "student"
      ? notices.filter((n) => studentCanSeeNotice(req.user, n))
      : notices;
  res.json(visible);
});

router.use(protect, facultyOnly);

router.get("/", async (req, res) => {
  res.json(await Notice.find({ faculty: req.user._id }).sort({ pinned: -1, createdAt: -1 }).limit(LIST_LIMIT));
});

router.post("/", async (req, res) => {
  try {
    const { title, body, category, audience, pinned, expiresAt, notifyStudents } = req.body;
    const n = await Notice.create({ title, body, category, audience, pinned, expiresAt: expiresAt || null, faculty: req.user._id });
    if (notifyStudents) {
      notifyStudentsOfNotice(n, req.user).catch((e) => console.error("Notice email failed:", e.message));
    }
    res.status(201).json(n);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { title, body, category, audience, pinned, expiresAt } = req.body;
    const n = await Notice.findOneAndUpdate(
      { _id: req.params.id, faculty: req.user._id },
      { title, body, category, audience, pinned, expiresAt: expiresAt || null },
      { new: true, runValidators: true }
    );
    if (!n) return res.status(404).json({ message: "Notice not found" });
    res.json(n);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  const n = await Notice.findOneAndDelete({ _id: req.params.id, faculty: req.user._id });
  if (!n) return res.status(404).json({ message: "Notice not found" });
  res.json({ message: "Deleted" });
});

module.exports = router;
