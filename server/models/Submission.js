const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

    answerText: { type: String, default: "" }, // typed answer, or text extracted from the uploaded file
    file: { originalName: String, filename: String, size: Number },

    submittedAt: { type: Date, default: Date.now },
    isLate: { type: Boolean, default: false },

    // submitted -> evaluating -> evaluated (or failed / manual when AI is switched off)
    status: { type: String, enum: ["submitted", "evaluating", "evaluated", "failed", "manual"], default: "submitted" },

    ai: {
      marks: { type: Number, default: null },
      feedback: { type: String, default: "" },
      strengths: { type: [String], default: [] },
      improvements: { type: [String], default: [] },
      breakdown: [{ criterion: String, score: Number, max: Number, _id: false }],
      method: { type: String, enum: ["gemini", "local", null], default: null },
      error: { type: String, default: "" },
      evaluatedAt: { type: Date, default: null },
    },

    // What the student finally sees. Starts as the AI marks; faculty can override.
    marks: { type: Number, default: null, min: 0 },
    facultyRemark: { type: String, default: "" },
    marksSource: { type: String, enum: ["ai", "faculty", null], default: null },

    // Faculty must explicitly release results before students can see marks/feedback.
    // false = result is private (student sees "Awaiting release"); true = student can see marks.
    released: { type: Boolean, default: false },

    isSample: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// One submission per student per assignment (a resubmission before the deadline replaces it).
submissionSchema.index({ task: 1, student: 1 }, { unique: true });
submissionSchema.index({ student: 1, submittedAt: -1 });
submissionSchema.index({ task: 1, submittedAt: -1 });

module.exports = mongoose.model("Submission", submissionSchema);
