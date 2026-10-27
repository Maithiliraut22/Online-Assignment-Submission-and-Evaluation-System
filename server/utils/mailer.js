const nodemailer = require("nodemailer");
const User = require("../models/User");
const { pdfPath } = require("../middleware/upload");
const { studentCanSeeTask, studentCanSeeNotice } = require("./visibility");

let transporter = null;
const smtpReady = () => process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

// Anything typed by a user goes through this before it is put into an email.
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const fmt = (d) =>
  new Date(d).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Kolkata" });

const row = (label, value) =>
  value ? `<tr><td style="padding:6px 12px 6px 0;color:#6b7280;vertical-align:top">${label}</td><td>${value}</td></tr>` : "";

const shell = (heading, inner) => `
  <div style="font-family:Arial,sans-serif;max-width:580px;margin:auto;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
    <div style="background:#1e3a8a;color:#fff;padding:16px 20px"><h2 style="margin:0">${esc(heading)}</h2></div>
    <div style="padding:20px;color:#111827">${inner}
      <p style="color:#6b7280;font-size:13px;margin-top:22px">Sent automatically by the Online Assignment Submission and Evaluation System.</p>
    </div>
  </div>`;

// Table of task details, different for assignments and tests.
function taskRows(task) {
  if (task.type === "test") {
    return [
      row("Title", `<b>${esc(task.title)}</b>`),
      row("Subject", esc(task.subject)),
      row("Class", esc(task.classGroup)),
      row("Test type", esc(task.testType)),
      row("Mode", esc(task.mode) + (task.venue ? ` (${esc(task.venue)})` : "")),
      row("Starts", `<b>${fmt(task.startTime)}</b>`),
      row("Ends", `<b>${fmt(task.endTime)}</b>`),
      row("Duration", task.durationMinutes ? `${task.durationMinutes} minutes` : ""),
      row("Total marks", task.maxMarks),
      row("Passing marks", task.passingMarks || ""),
      row("Questions", task.numberOfQuestions || ""),
      row("Negative marking", task.negativeMarking ? "Yes" : "No"),
      row("Instructions", esc(task.description).replace(/\n/g, "<br>")),
    ].join("");
  }
  return [
    row("Title", `<b>${esc(task.title)}</b>`),
    row("Subject", esc(task.subject)),
    row("Class", esc(task.classGroup)),
    row("Due", `<b>${fmt(task.dueDate)}</b>`),
    row("Max marks", task.maxMarks),
    row("Late submission", task.allowLateSubmission ? "Allowed" : "Not allowed"),
    row("Details", esc(task.description).replace(/\n/g, "<br>")),
    row("Question paper", task.pdf?.originalName ? `${esc(task.pdf.originalName)} (attached)` : ""),
  ].join("");
}

// Low-level send. Without SMTP settings it prints to the console so development still works.
async function send({ to, bcc, subject, html, attachments }) {
  if (!smtpReady()) {
    console.log(`[mail:dev] To: ${to || "(bcc list)"} ${bcc ? `| ${bcc.length} recipients` : ""} | ${subject}`);
    return "logged";
  }
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    bcc,
    subject,
    html,
    attachments,
  });
  return "sent";
}

/** Reminder to the faculty member before a due date / test start. */
async function sendReminderEmail(faculty, task, isTest = false) {
  const kind = task.type === "test" ? "Test" : "Assignment";
  const when = task.type === "test" ? "starts" : "is due";
  const subject = `${isTest ? "[TEST] " : ""}Reminder: ${kind} "${task.title}" ${when} ${fmt(task.dueDate)}`;
  const html = shell(
    "Faculty Portal Reminder",
    `<p>Hello ${esc(faculty.name)},</p>
     <p>This is a reminder for the ${kind.toLowerCase()} you assigned:</p>
     <table style="width:100%;border-collapse:collapse">${taskRows(task)}</table>`
  );
  return send({ to: faculty.email, subject, html });
}

/** Tells every student about a new assignment or test (PDF is attached for assignments). */
async function notifyStudentsOfTask(task, faculty) {
  const students = await User.find({ role: "student" }).select("email classGroup department year");
  const emails = [...new Set(students.filter((s) => studentCanSeeTask(s, task)).map((s) => s.email).filter(Boolean))];
  if (!emails.length) {
    console.log("[notify] No student emails found - nobody to notify");
    return 0;
  }
  const kind = task.type === "test" ? "Test" : "Assignment";
  const subject = `New ${kind.toLowerCase()}: ${task.title} (${task.subject})`;
  const html = shell(
    `New ${kind} Posted`,
    `<p>${esc(faculty.name)} has posted a new ${kind.toLowerCase()}.</p>
     <table style="width:100%;border-collapse:collapse">${taskRows(task)}</table>`
  );
  const attachments =
    task.type === "assignment" && task.pdf?.filename
      ? [{ filename: task.pdf.originalName || "assignment.pdf", path: pdfPath(task.pdf.filename) }]
      : undefined;

  // BCC in batches so students never see each other's addresses and servers don't reject huge lists.
  for (let i = 0; i < emails.length; i += 50) {
    await send({ to: process.env.SMTP_USER || faculty.email, bcc: emails.slice(i, i + 50), subject, html, attachments });
  }
  return emails.length;
}

/** Tells every student about a new notice. */
async function notifyStudentsOfNotice(notice, faculty) {
  const students = await User.find({ role: "student" }).select("email classGroup department year");
  const emails = [...new Set(students.filter((s) => studentCanSeeNotice(s, notice)).map((s) => s.email).filter(Boolean))];
  if (!emails.length) return 0;
  const html = shell(
    `Notice: ${notice.title}`,
    `<p><b>${esc(notice.category)}</b> &middot; ${esc(notice.audience)}</p>
     <p>${esc(notice.body).replace(/\n/g, "<br>")}</p>
     <p style="color:#6b7280">Posted by ${esc(faculty.name)}</p>`
  );
  for (let i = 0; i < emails.length; i += 50) {
    await send({ to: process.env.SMTP_USER || faculty.email, bcc: emails.slice(i, i + 50), subject: `Notice: ${notice.title}`, html });
  }
  return emails.length;
}

module.exports = { sendReminderEmail, notifyStudentsOfTask, notifyStudentsOfNotice, smtpReady };
