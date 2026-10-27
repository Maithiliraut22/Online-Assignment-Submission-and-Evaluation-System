/**
 * Class / audience matching for students.
 *
 * Legacy / unassigned records stay visible:
 *   - empty classGroup on a task
 *   - empty audience, "All Students", or "All" on a notice
 *   - students with no classGroup (older accounts) still see targeted records
 *
 * Students who have a classGroup only see unassigned records plus those that
 * match their classGroup, department, or year (case-insensitive exact match).
 */

const LIST_LIMIT = 200;

const norm = (v) => String(v || "").trim().toLowerCase();

function isUnscoped(value) {
  const v = norm(value);
  return !v || v === "all students" || v === "all";
}

function studentScopeTags(user) {
  return [user?.classGroup, user?.department, user?.year].map(norm).filter(Boolean);
}

function studentMatchesScope(user, scope) {
  if (isUnscoped(scope)) return true;
  const classGroup = norm(user?.classGroup);
  if (!classGroup) return true;
  const needle = norm(scope);
  return studentScopeTags(user).includes(needle);
}

function studentCanSeeTask(user, task) {
  return studentMatchesScope(user, task?.classGroup);
}

function studentCanSeeNotice(user, notice) {
  return studentMatchesScope(user, notice?.audience);
}

module.exports = {
  LIST_LIMIT,
  isUnscoped,
  studentMatchesScope,
  studentCanSeeTask,
  studentCanSeeNotice,
};
