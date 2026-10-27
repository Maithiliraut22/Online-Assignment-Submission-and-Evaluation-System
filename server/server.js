
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const startReminderJob = require("./utils/reminderJob");

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL?.split(",") || "*" }));
app.use(express.json());

app.use("/api/auth", require("./routes/auth"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/tasks", require("./routes/tasks"));
app.use("/api/notices", require("./routes/notices"));
app.use("/api/student", require("./routes/student"));
app.use("/api/submissions", require("./routes/submissions"));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

const PORT = process.env.PORT || 5001;

connectDB()
  .then(() => {
    // Do not automatically create sample faculty or student accounts.
    startReminderJob();

    app.listen(PORT, () => {
      console.log(`API running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Could not connect to MongoDB:", error.message);
    process.exit(1);
  });
