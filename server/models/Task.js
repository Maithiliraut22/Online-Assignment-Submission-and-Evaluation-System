const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    faculty: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["assignment", "test"], required: true },
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    classGroup: { type: String, trim: true, default: "" }, // e.g. "TY-CSE-A"
    description: { type: String, trim: true, default: "" }, // assignment: description, test: instructions
    maxMarks: { type: Number, default: 100, min: 0 },

    // Assignment: submission deadline.
    // Test: automatically set to startTime (so reminders and sorting keep working).
    dueDate: { type: Date, required: true },
    allowLateSubmission: { type: Boolean, default: false }, // assignments only

    // Assignment question paper uploaded by faculty (PDF)
    pdf: {
      originalName: { type: String },
      filename: { type: String }, // random name on disk
      size: { type: Number },
    },

    // ---- Test-only fields ----
    testType: { type: String, enum: ["Unit Test", "Mid-Term", "Final Exam", "Quiz", "Practical", "Viva"], default: "Unit Test" },
    mode: { type: String, enum: ["Online", "Offline"], default: "Online" },
    venue: { type: String, trim: true, default: "" }, // room / link
    startTime: { type: Date },
    endTime: { type: Date },
    durationMinutes: { type: Number, default: 0 },
    passingMarks: { type: Number, default: 0, min: 0 },
    numberOfQuestions: { type: Number, default: 0, min: 0 },
    negativeMarking: { type: Boolean, default: false },
    attemptsAllowed: { type: Number, default: 1, min: 1 },

    // AI evaluation setup (assignments only): what the AI compares a student's answer against
    evaluation: {
      autoEvaluate: { type: Boolean, default: true },
      modelAnswer: { type: String, trim: true, default: "" },
      keywords: { type: [String], default: [] },
    },

    notifyStudents: { type: Boolean, default: false }, // email students when created
    studentsNotifiedAt: { type: Date, default: null },

    reminder: {
      enabled: { type: Boolean, default: false },
      offsetMinutes: { type: Number, default: 1440 }, // how long before dueDate
      remindAt: { type: Date, default: null },
      sentAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

taskSchema.pre("validate", function (next) {
  if (this.type === "test") {
    if (!this.startTime || !this.endTime) return next(new Error("Test start time and end time are required"));
    if (this.endTime <= this.startTime) return next(new Error("Test end time must be after the start time"));
    const windowMin = (this.endTime - this.startTime) / 60000;
    if (this.durationMinutes > windowMin) return next(new Error("Duration cannot be longer than the time between start and end"));
    if (this.passingMarks > this.maxMarks) return next(new Error("Passing marks cannot be more than total marks"));
    this.dueDate = this.startTime;
  }
  next();
});

// Keep remindAt in sync with dueDate + offset.
taskSchema.pre("save", function (next) {
  const r = this.reminder;
  if (r.enabled) {
    if (this.isModified("dueDate") || this.isModified("reminder.offsetMinutes") || this.isModified("reminder.enabled")) {
      r.remindAt = new Date(this.dueDate.getTime() - r.offsetMinutes * 60000);
      r.sentAt = null;
    }
  } else {
    r.remindAt = null;
  }
  next();
});

taskSchema.index({ faculty: 1, type: 1, createdAt: -1 });
taskSchema.index({ faculty: 1, dueDate: 1 });
taskSchema.index({ type: 1, classGroup: 1, createdAt: -1 });

module.exports = mongoose.model("Task", taskSchema);
