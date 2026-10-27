const cron = require("node-cron");
const Task = require("../models/Task");
const { sendReminderEmail } = require("./mailer");

async function runOnce() {
  const now = new Date();
  const due = await Task.find({
    "reminder.enabled": true,
    "reminder.sentAt": null,
    "reminder.remindAt": { $lte: now },
    dueDate: { $gt: now }, // do not remind about things already past
  }).populate("faculty");

  for (const task of due) {
    try {
      await sendReminderEmail(task.faculty, task);
      task.reminder.sentAt = new Date();
      await task.save();
      console.log(`Reminder sent for "${task.title}" -> ${task.faculty.email}`);
    } catch (err) {
      // sentAt stays null, so it is retried on the next tick
      console.error(`Reminder failed for "${task.title}":`, err.message);
    }
  }
}

// Checks every minute.
module.exports = function startReminderJob() {
  cron.schedule("* * * * *", () => runOnce().catch((e) => console.error("Reminder job error:", e.message)));
  console.log("Reminder scheduler running (every minute)");
};
