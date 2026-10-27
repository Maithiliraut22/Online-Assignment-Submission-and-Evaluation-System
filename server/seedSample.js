// Loads the sample dataset: students, assignments (with model answers) and graded submissions.
//   npm run seed:sample          add the data (safe to run again)
//   npm run seed:sample:reset    remove the sample data first, then add it again
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/User");
const Task = require("./models/Task");
const Submission = require("./models/Submission");
const { ensureAccounts } = require("./utils/ensureAccounts");
const { evaluateSubmission } = require("./utils/aiEvaluator");
const { STUDENTS, ASSIGNMENTS, ANSWERS, DAY } = require("./data/sampleData");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Database:", mongoose.connection.name);
  await ensureAccounts();
  const faculty = await User.findOne({ username: "FAC1001" });

  const titles = ASSIGNMENTS.map((a) => a.title);
  if (process.argv.includes("--reset")) {
    const old = await Task.find({ faculty: faculty._id, title: { $in: titles } }).select("_id");
    const del = await Submission.deleteMany({ $or: [{ isSample: true }, { task: { $in: old.map((t) => t._id) } }] });
    await Task.deleteMany({ _id: { $in: old.map((t) => t._id) } });
    await User.deleteMany({ username: { $in: STUDENTS.map((s) => s.username) } });
    console.log(`Removed sample data (${del.deletedCount} submissions).`);
  }

  // Students (password for all: Student@123)
  const students = {};
  for (const s of STUDENTS) {
    students[s.username] = (await User.findOne({ username: s.username })) ||
      (await User.create({ ...s, password: "Student@123", department: "Computer Science" }));
  }
  // The built-in demo student can see the sample too.
  students.STU2204 = await User.findOne({ username: "STU2204" });

  let graded = 0;
  for (const a of ASSIGNMENTS) {
    let task = await Task.findOne({ faculty: faculty._id, title: a.title });
    if (!task) {
      task = await Task.create({
        faculty: faculty._id, type: "assignment", title: a.title, subject: a.subject, classGroup: a.classGroup,
        description: a.description, maxMarks: a.maxMarks, dueDate: new Date(Date.now() + a.dueOffsetDays * DAY),
        allowLateSubmission: false,
        evaluation: { autoEvaluate: true, modelAnswer: a.modelAnswer, keywords: a.keywords },
      });
    }
    const answers = ANSWERS[a.key] || {};
    for (const [username, text] of Object.entries(answers)) {
      if (await Submission.findOne({ task: task._id, student: students[username]._id })) continue;
      const sub = await Submission.create({
        task: task._id, student: students[username]._id, answerText: text, isSample: true,
        submittedAt: new Date(task.dueDate.getTime() - (1 + Math.random() * 3) * DAY),
      });
      await evaluateSubmission(sub, task, { forceLocal: true }); // deterministic marks for the sample
      graded++;
    }
  }

  console.log(`Sample data ready. ${graded} new submissions graded.`);
  console.log("Faculty: FAC1001 / Faculty@123    Students: STU2301 ... STU2308 / Student@123");
  await mongoose.disconnect();
})().catch((e) => { console.error("Sample seed failed:", e.message); process.exit(1); });
