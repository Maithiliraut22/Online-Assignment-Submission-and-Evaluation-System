const mongoose = require("mongoose");

const noticeSchema = new mongoose.Schema(
  {
    faculty: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    category: { type: String, enum: ["General", "Exam", "Assignment", "Holiday", "Urgent"], default: "General" },
    audience: { type: String, trim: true, default: "All Students" },
    pinned: { type: Boolean, default: false },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

noticeSchema.index({ faculty: 1, createdAt: -1 });
noticeSchema.index({ expiresAt: 1, pinned: -1, createdAt: -1 });

module.exports = mongoose.model("Notice", noticeSchema);
