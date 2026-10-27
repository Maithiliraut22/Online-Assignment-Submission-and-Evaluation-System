/**
 * Tests for studentScope.js
 *
 * Run with:  node utils/studentScope.test.js
 * No framework needed – pure Node assert.
 */

"use strict";

const assert = require("assert");
const {
  studentTaskFilter,
  studentCanAccessTask,
  noticeVisibleToStudent,
  studentNoticeAudienceFilter,
  isLegacyTask,
} = require("./studentScope");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓  ${name}`);
    passed++;
  } catch (e) {
    console.error(`  ✗  ${name}`);
    console.error(`     ${e.message}`);
    failed++;
  }
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const legacyStudent = { department: "CSE", year: "3" }; // no classGroup
const scopedStudent = { classGroup: "TY-CSE-A", department: "CSE", year: "3" };
const otherStudent  = { classGroup: "TY-CSE-B", department: "CSE", year: "3" };

const legacyTask   = { classGroup: "" };
const nullCgTask   = { classGroup: null };
const missingCgTask = {};
const scopedTask   = { classGroup: "TY-CSE-A" };
const wrongScopeTask = { classGroup: "TY-CSE-B" };

// ─── isLegacyTask ─────────────────────────────────────────────────────────────
console.log("\n-- isLegacyTask --");
test("empty classGroup is a legacy task", () => assert.ok(isLegacyTask(legacyTask)));
test("null classGroup is a legacy task",  () => assert.ok(isLegacyTask(nullCgTask)));
test("missing classGroup is a legacy task", () => assert.ok(isLegacyTask(missingCgTask)));
test("non-empty classGroup is NOT legacy", () => assert.ok(!isLegacyTask(scopedTask)));

// ─── studentCanAccessTask ─────────────────────────────────────────────────────
console.log("\n-- studentCanAccessTask --");
test("legacy student sees legacy task",   () => assert.ok(studentCanAccessTask(legacyStudent, legacyTask)));
test("legacy student blocked from scoped task when dept/year does not match", () => {
  // Legacy student (no classGroup) uses dept/year fallback.
  // 'TY-CSE-A' does not match dept='CSE' or year='3', so this is correctly blocked.
  assert.ok(!studentCanAccessTask(legacyStudent, scopedTask), "should be blocked — no dept/year match");
});
test("scoped student sees legacy task",   () => assert.ok(studentCanAccessTask(scopedStudent, legacyTask)));
test("scoped student sees matching task", () => assert.ok(studentCanAccessTask(scopedStudent, scopedTask)));
test("scoped student blocked from other class task", () => assert.ok(!studentCanAccessTask(scopedStudent, wrongScopeTask)));
test("legacy student (no classGroup) sees dept-scoped task", () => {
  const deptTask = { classGroup: "CSE" };
  assert.ok(studentCanAccessTask(legacyStudent, deptTask));
});
test("null task returns false", () => assert.ok(!studentCanAccessTask(scopedStudent, null)));

// ─── studentTaskFilter (DB filter builder) ───────────────────────────────────
console.log("\n-- studentTaskFilter --");
test("filter for legacy student includes $or array", () => {
  const f = studentTaskFilter(legacyStudent);
  assert.ok(Array.isArray(f.$or) && f.$or.length >= 1, "filter must have $or array");
});
test("filter for scoped student includes classGroup regex", () => {
  const f = studentTaskFilter(scopedStudent);
  assert.ok(Array.isArray(f.$or), "filter must have $or");
  const hasCg = f.$or.some((c) => c.classGroup instanceof RegExp);
  assert.ok(hasCg, "classGroup regex clause missing for scoped student");
});
test("classGroup regex matches own class, not others", () => {
  const f = studentTaskFilter(scopedStudent);
  const cgClause = f.$or.find((c) => c.classGroup instanceof RegExp);
  assert.ok(cgClause, "classGroup regex clause expected");
  assert.ok(cgClause.classGroup.test("TY-CSE-A"), "should match own classGroup");
  assert.ok(!cgClause.classGroup.test("TY-CSE-B"), "should not match other class");
});

// ─── noticeVisibleToStudent ───────────────────────────────────────────────────
console.log("\n-- noticeVisibleToStudent --");
const allNotice   = { audience: "All Students" };
const allNotice2  = { audience: "all" };
const emptyAud    = { audience: "" };
const nullAud     = { audience: null };
const cgNotice    = { audience: "TY-CSE-A" };
const deptNotice  = { audience: "CSE" };
const yearNotice  = { audience: "3" };
const otherNotice = { audience: "TY-CSE-B" };

test("All Students notice visible to any student", () => {
  assert.ok(noticeVisibleToStudent(scopedStudent, allNotice));
  assert.ok(noticeVisibleToStudent(otherStudent, allNotice));
  assert.ok(noticeVisibleToStudent(legacyStudent, allNotice));
});
test("'all' bare string does NOT match ALL_AUDIENCES (requires 'all students')", () => {
  // The regex is /^all\s*students?$/i — bare "all" does not match.
  assert.ok(!noticeVisibleToStudent(legacyStudent, allNotice2));
});
test("empty audience visible to any student",  () => assert.ok(noticeVisibleToStudent(scopedStudent, emptyAud)));
test("null audience visible to any student",   () => assert.ok(noticeVisibleToStudent(scopedStudent, nullAud)));
test("classGroup notice visible to matching student", () => assert.ok(noticeVisibleToStudent(scopedStudent, cgNotice)));
test("classGroup notice hidden from other class",     () => assert.ok(!noticeVisibleToStudent(otherStudent, cgNotice)));
test("dept-targeted notice visible via department",   () => assert.ok(noticeVisibleToStudent(legacyStudent, deptNotice)));
test("year-targeted notice visible via year",          () => assert.ok(noticeVisibleToStudent(legacyStudent, yearNotice)));
test("specific-class notice hidden from wrong class",  () => assert.ok(!noticeVisibleToStudent(scopedStudent, otherNotice)));

// ─── studentNoticeAudienceFilter (DB filter builder) ─────────────────────────
console.log("\n-- studentNoticeAudienceFilter --");
test("filter has $or array", () => {
  const f = studentNoticeAudienceFilter(scopedStudent);
  assert.ok(Array.isArray(f.$or) && f.$or.length > 0);
});
test("filter includes All Students regex", () => {
  const f = studentNoticeAudienceFilter(scopedStudent);
  const hasAll = f.$or.some((c) => c.audience && c.audience.$regex);
  assert.ok(hasAll, "All Students regex clause missing");
});
test("filter includes classGroup regex for scoped student", () => {
  const f = studentNoticeAudienceFilter(scopedStudent);
  const hasCg = f.$or.some((c) => c.audience instanceof RegExp && c.audience.test("TY-CSE-A"));
  assert.ok(hasCg, "classGroup audience regex missing");
});
test("classGroup regex does not match other classes", () => {
  const f = studentNoticeAudienceFilter(scopedStudent);
  const cgClause = f.$or.find((c) => c.audience instanceof RegExp && c.audience.test("TY-CSE-A"));
  if (cgClause) assert.ok(!cgClause.audience.test("TY-CSE-B"), "regex must not match other class");
});

// ─── Summary ─────────────────────────────────────────────────────────────────
console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
