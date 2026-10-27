/**
 * Which tasks/notices a student may see.
 *
 * Legacy tasks/notices (empty classGroup / "All Students" audience) stay visible to everyone.
 * Scoped tasks require a matching student classGroup, or exact department/year on the task classGroup
 * when the student has no classGroup set yet (backward-compatible for existing accounts).
 */

const norm = (s) => String(s || "").trim().toLowerCase();

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isLegacyTask = (task) => !norm(task?.classGroup);

/** MongoDB filter fragment: tasks visible to this student (combine with type etc.). */
function studentTaskFilter(user) {
  const legacy = {
    $or: [{ classGroup: "" }, { classGroup: null }, { classGroup: { $exists: false } }],
  };

  const scoped = [];
  const cg = norm(user.classGroup);
  if (cg) {
    scoped.push({ classGroup: new RegExp(`^${escapeRegex(cg)}$`, "i") });
  } else {
    const dept = norm(user.department);
    const year = norm(user.year);
    if (dept) scoped.push({ classGroup: new RegExp(`^${escapeRegex(dept)}$`, "i") });
    if (year) scoped.push({ classGroup: new RegExp(`^${escapeRegex(year)}$`, "i") });
  }

  return { $or: [legacy, ...scoped] };
}

function studentCanAccessTask(user, task) {
  if (!task) return false;
  if (isLegacyTask(task)) return true;
  const taskCg = norm(task.classGroup);
  const studentCg = norm(user.classGroup);
  if (studentCg && studentCg === taskCg) return true;
  if (!studentCg) {
    const dept = norm(user.department);
    const year = norm(user.year);
    if (dept && dept === taskCg) return true;
    if (year && year === taskCg) return true;
  }
  return false;
}

const ALL_AUDIENCES = /^all\s*students?$/i;

function noticeVisibleToStudent(user, notice) {
  const aud = String(notice?.audience || "").trim();
  if (!aud || ALL_AUDIENCES.test(aud)) return true;

  const target = norm(aud);
  const cg = norm(user.classGroup);
  if (cg && cg === target) return true;
  if (norm(user.department) === target) return true;
  if (norm(user.year) === target) return true;
  return false;
}

/** MongoDB filter for active notices (expiry applied separately). Post-filter if needed for audience. */
function studentNoticeAudienceFilter(user) {
  const aud = [];
  aud.push({ audience: { $in: [null, ""] } });
  aud.push({ audience: { $regex: ALL_AUDIENCES } });

  const cg = norm(user.classGroup);
  if (cg) aud.push({ audience: new RegExp(`^${escapeRegex(cg)}$`, "i") });

  const dept = norm(user.department);
  if (dept) aud.push({ audience: new RegExp(`^${escapeRegex(dept)}$`, "i") });

  const year = norm(user.year);
  if (year) aud.push({ audience: new RegExp(`^${escapeRegex(year)}$`, "i") });

  return { $or: aud };
}

module.exports = {
  studentTaskFilter,
  studentCanAccessTask,
  noticeVisibleToStudent,
  studentNoticeAudienceFilter,
  isLegacyTask,
};
