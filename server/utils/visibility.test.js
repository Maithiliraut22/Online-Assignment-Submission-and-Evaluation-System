const assert = require("assert");
const { isUnscoped, studentMatchesScope, studentCanSeeTask, studentCanSeeNotice } = require("./visibility");

const legacyStudent = { department: "Computer Science", year: "3" };
const targetedStudent = { classGroup: "TY-CSE-A", department: "Computer Science", year: "3" };
const otherClass = { classGroup: "TY-CSE-B", department: "Computer Science", year: "3" };

assert.equal(isUnscoped(""), true);
assert.equal(isUnscoped("All Students"), true);
assert.equal(isUnscoped("TY-CSE-A"), false);

assert.equal(studentCanSeeTask(legacyStudent, { classGroup: "" }), true);
assert.equal(studentCanSeeTask(legacyStudent, { classGroup: "TY-CSE-A" }), true);
assert.equal(studentCanSeeTask(targetedStudent, { classGroup: "" }), true);
assert.equal(studentCanSeeTask(targetedStudent, { classGroup: "TY-CSE-A" }), true);
assert.equal(studentCanSeeTask(targetedStudent, { classGroup: "Computer Science" }), true);
assert.equal(studentCanSeeTask(otherClass, { classGroup: "TY-CSE-A" }), false);

assert.equal(studentCanSeeNotice(targetedStudent, { audience: "All Students" }), true);
assert.equal(studentCanSeeNotice(targetedStudent, { audience: "TY-CSE-A" }), true);
assert.equal(studentCanSeeNotice(otherClass, { audience: "TY-CSE-A" }), false);
assert.equal(studentMatchesScope(legacyStudent, "TY-CSE-A"), true);

console.log("visibility.test.js: all assertions passed");
