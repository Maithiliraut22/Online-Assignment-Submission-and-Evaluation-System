/**
 * Username convention (shared by student and faculty portals)
 *
 *   Faculty : FAC + 4 digits      e.g. FAC1001, FAC2045
 *   Student : anything else       e.g. roll number / student ID
 *
 * The login screen uses this to decide which dashboard to open.
 */
const FACULTY_REGEX = /^FAC\d{4}$/;

const normalizeUsername = (u = "") => String(u).trim().toUpperCase();

const roleFromUsername = (username) =>
  FACULTY_REGEX.test(normalizeUsername(username)) ? "faculty" : "student";

const facultyUsernameFromNumber = (num) => {
  const value = Number(num);
  if (!Number.isFinite(value)) return null;
  return `FAC${String(Math.max(0, Math.round(value))).padStart(4, "0")}`;
};

const buildFacultyUsername = async (UserModel) => {
  let next = 1001;
  const usedNames = await UserModel.find({ username: /^FAC\d{4}$/ }, { username: 1 }).lean();
  const values = usedNames
    .map((u) => Number(String(u.username).replace(/^FAC/, "")))
    .filter((n) => Number.isFinite(n));

  if (values.length) {
    next = Math.max(...values) + 1;
  }
  return facultyUsernameFromNumber(next);
};

const buildStudentUsername = (studentId = "") => {
  const raw = String(studentId || "").trim();
  if (!raw) return "";
  return normalizeUsername(raw);
};

module.exports = {
  FACULTY_REGEX,
  normalizeUsername,
  roleFromUsername,
  facultyUsernameFromNumber,
  buildFacultyUsername,
  buildStudentUsername,
};
