const jwt = require("jsonwebtoken");
const User = require("../models/User");

exports.protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Not authenticated" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "User no longer exists" });

    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: "Session expired. Please log in again." });
  }
};

exports.studentOnly = (req, res, next) => {
  if (req.user?.role !== "student") {
    return res.status(403).json({ message: "Student access only" });
  }
  next();
};

exports.facultyOnly =(req, res, next) => {
  if (req.user?.role !== "faculty") {
    return res.status(403).json({ message: "Faculty access only" });
  }
  next();
};
