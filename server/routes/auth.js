const express = require("express");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const {
  normalizeUsername,
  roleFromUsername,
  buildFacultyUsername,
  buildStudentUsername,
  FACULTY_REGEX,
} = require("../utils/usernamePattern");

const router = express.Router();

const sign = (user) =>
  jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

const publicUser = (user) => ({
  id: user._id,
  username: user.username,
  name: user.name,
  email: user.email,
  department: user.department,
  year: user.year || "",
  classGroup: user.classGroup || "",
  role: user.role,
});

router.post("/register-faculty", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const department = String(req.body.department || "").trim();
    const password = String(req.body.password || "");

    if (!name || !email || !department || !password) {
      return res.status(400).json({ message: "Please fill in all fields." });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must contain at least 6 characters." });
    }

    const existing = await User.findOne({ $or: [{ email }, { username: email.toUpperCase() }] });
    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists. Please sign in." });
    }

    const username = await buildFacultyUsername(User);
    const user = await User.create({
      username,
      name,
      email,
      department,
      password,
      role: "faculty",
    });

    return res.status(201).json({
      message: "Faculty account created successfully.",
      token: sign(user),
      role: user.role,
      redirectTo: "/faculty",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Faculty registration error:", error);
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    return res.status(500).json({ message: "Could not create account. Please try again." });
  }
});

router.post("/register-student", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const studentId = String(req.body.studentId || "").trim();
    const department = String(req.body.department || "").trim();
    const year = String(req.body.year || "").trim();
    const classGroup = String(req.body.classGroup || "").trim();
    const password = String(req.body.password || "");

    if (!name || !email || !studentId || !department || !year || !password) {
      return res.status(400).json({ message: "Please fill in all required fields." });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }

    if (FACULTY_REGEX.test(studentId.trim().toUpperCase())) {
      return res.status(400).json({ message: "Student ID cannot use the faculty FAC#### format." });
    }

    const domain = email.split("@")[1]?.toLowerCase() || "";
    const collegePatterns = [
      /\.edu$/, /\.edu\.[a-z]{2}$/, /\.ac\.[a-z]{2}$/, /\.ac$/, /\.university\./,
      /\.college\./, /\.institute\./, /\.school\./, /\.univ\./,
    ];
    if (collegePatterns.some((p) => p.test(domain))) {
      return res.status(400).json({
        message: "Please use your personal email address (e.g. Gmail, Outlook, Yahoo). College or university email addresses are not accepted for registration.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters long." });
    }

    const byEmail = await User.findOne({ email });
    if (byEmail) {
      return res.status(409).json({ message: "An account with this email already exists. Please sign in." });
    }

    const byStudentId = await User.findOne({ studentId });
    if (byStudentId) {
      return res.status(409).json({ message: "An account with this Student ID already exists." });
    }

    const username = buildStudentUsername(studentId);
    if (!username) {
      return res.status(400).json({ message: "Please provide a valid Student ID." });
    }

    const user = await User.create({
      username,
      name,
      email,
      studentId,
      department,
      year,
      classGroup,
      password,
      role: "student",
    });

    return res.status(201).json({
      message: "Student account created successfully. You can now sign in.",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Student registration error:", error);
    if (error.code === 11000) {
      const field = error.keyPattern?.studentId ? "Student ID" : "email";
      return res.status(409).json({ message: `An account with this ${field} already exists.` });
    }
    return res.status(500).json({ message: "Could not create account. Please try again." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const identifier = String(req.body.username ?? req.body.email ?? "").trim();
    const password = String(req.body.password || "");
    const loginType = String(req.body.loginType || "").toLowerCase();

    if (!identifier || !password) {
      return res.status(400).json({ message: "Email or ID and password are required." });
    }

    if (loginType !== "student" && loginType !== "faculty") {
      return res.status(400).json({ message: "Please select Student Login or Faculty Login." });
    }

    const query = identifier.includes("@")
      ? { email: identifier.toLowerCase() }
      : { username: normalizeUsername(identifier) };

    const user = await User.findOne(query).select("+password");
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: "Invalid email/ID or password." });
    }

    const expectedRole = roleFromUsername(user.username || identifier);
    if (user.role !== expectedRole) {
      const actual = expectedRole === "faculty" ? "Faculty Login" : "Student Login";
      return res.status(403).json({
        message: `This account is not registered as a ${expectedRole}. Please use ${actual}.`,
      });
    }

    if (user.role !== loginType) {
      const actual = user.role === "faculty" ? "Faculty Login" : "Student Login";
      return res.status(403).json({
        message: `This account is not registered as a ${loginType}. Please use ${actual}.`,
      });
    }

    return res.json({
      token: sign(user),
      role: user.role,
      redirectTo: user.role === "faculty" ? "/faculty" : process.env.STUDENT_PORTAL_URL || "/student",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Login failed. Please try again." });
  }
});

router.get("/me", protect, (req, res) => {
  res.json(publicUser(req.user));
});

module.exports = router;
