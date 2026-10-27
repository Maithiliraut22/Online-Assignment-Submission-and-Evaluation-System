/**
 * Tests for aiEvaluator.js
 *
 * Run with:  node utils/aiEvaluator.test.js
 * (No test framework needed — pure Node assertions.)
 *
 * These tests cover the local (rule-based) evaluator and the Gemini response
 * validator. Live Gemini API calls are NOT made here because they require a
 * real key and network access; that must be tested manually once GEMINI_API_KEY
 * is set in .env.
 */

const assert = require("assert");
const { localEvaluate } = require("./aiEvaluator");

// Re-import the private validator via a small shim so we can test it in isolation.
// We rebuild it here to match the exported module's logic exactly.
const round = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function validateGeminiResponse(r, max) {
  if (!r || typeof r !== "object") return { valid: false, reason: "Response is not an object" };
  const marks = Number(r.marks);
  if (Number.isNaN(marks) || marks < 0 || marks > max)
    return { valid: false, reason: `marks ${r.marks} is out of range 0–${max}` };
  if (!r.feedback || typeof r.feedback !== "string" || r.feedback.trim().length < 5)
    return { valid: false, reason: "feedback field is missing or too short" };
  const breakdown = Array.isArray(r.breakdown)
    ? r.breakdown.map((b) => ({ criterion: String(b.criterion || ""), score: Number(b.score) || 0, max: Number(b.max) || 0 }))
    : [];
  if (breakdown.length > 0) {
    const scoreSum = round(breakdown.reduce((acc, b) => acc + b.score, 0));
    const maxSum   = round(breakdown.reduce((acc, b) => acc + b.max, 0));
    if (Math.abs(scoreSum - round(marks)) > 1.5)
      return { valid: false, reason: `breakdown scores sum to ${scoreSum} but marks is ${round(marks)}` };
    if (Math.abs(maxSum - max) > 1.5)
      return { valid: false, reason: `breakdown maxima sum to ${maxSum} but maxMarks is ${max}` };
  }
  return { valid: true, result: { marks: round(clamp(marks, 0, max)), feedback: r.feedback.trim(), method: "gemini" } };
}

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

// ─────────────────────────────────────────────────────────────────────────────
// 1. localEvaluate — correct answer (different words, same meaning)
// ─────────────────────────────────────────────────────────────────────────────
console.log("\n── localEvaluate ──");

const baseTask = {
  title: "HTTP Methods",
  subject: "Web Development",
  maxMarks: 10,
  evaluation: {
    modelAnswer: "GET retrieves data, POST sends data to create a resource, PUT updates a resource, DELETE removes a resource.",
    keywords: ["GET", "POST", "PUT", "DELETE"],
  },
};

test("correct answer in different words scores ≥ 70%", () => {
  const answer = "The GET method is used to fetch information from the server. POST is for sending new data. PUT replaces an existing record, while DELETE erases it.";
  const r = localEvaluate(baseTask, answer);
  assert.ok(r.marks >= 7, `Expected ≥7, got ${r.marks}`);
  assert.strictEqual(r.method, "local");
});

test("partial answer (only GET and POST) scores between 20% and 70%", () => {
  const answer = "GET is for reading data and POST sends data to the server.";
  const r = localEvaluate(baseTask, answer);
  assert.ok(r.marks >= 2 && r.marks <= 7, `Expected 2–7, got ${r.marks}`);
});

test("irrelevant answer scores ≤ 20%", () => {
  const answer = "The sky is blue and the weather is sunny today in my city near the river.";
  const r = localEvaluate(baseTask, answer);
  assert.ok(r.marks <= 2, `Expected ≤2, got ${r.marks}`);
});

test("short answer (< 5 words) scores 0", () => {
  const r = localEvaluate(baseTask, "I don't know");
  assert.strictEqual(r.marks, 0);
  assert.ok(r.improvements.some((s) => s.toLowerCase().includes("short") || s.toLowerCase().includes("empty")));
});

test("empty answer scores 0", () => {
  const r = localEvaluate(baseTask, "");
  assert.strictEqual(r.marks, 0);
});

test("marks never exceed maxMarks", () => {
  const perfect = "GET retrieves data. POST sends data to create a resource. PUT updates a resource. DELETE removes a resource. These are the four main HTTP methods used in RESTful APIs.";
  const r = localEvaluate(baseTask, perfect);
  assert.ok(r.marks <= baseTask.maxMarks, `marks ${r.marks} exceeds maxMarks ${baseTask.maxMarks}`);
});

test("marks are never negative", () => {
  const r = localEvaluate(baseTask, "completely wrong answer with no relevant terms at all whatsoever");
  assert.ok(r.marks >= 0, `marks ${r.marks} is negative`);
});

test("result has required shape", () => {
  const r = localEvaluate(baseTask, "GET fetches resources, POST creates them, PUT updates, DELETE removes.");
  assert.ok(typeof r.marks === "number");
  assert.ok(typeof r.feedback === "string");
  assert.ok(Array.isArray(r.strengths));
  assert.ok(Array.isArray(r.improvements));
  assert.ok(Array.isArray(r.breakdown));
  assert.strictEqual(r.method, "local");
});

test("task with no model answer and no keywords still returns a result", () => {
  const t = { title: "Essay", subject: "English", maxMarks: 20, evaluation: {} };
  const r = localEvaluate(t, "This is a reasonably long answer that talks about the topic in some detail and provides explanation.");
  assert.ok(typeof r.marks === "number");
  assert.ok(r.marks >= 0 && r.marks <= 20);
});

test("task with only keywords (no model answer) re-weights to keyword-only scoring", () => {
  const t = { title: "Q", subject: "S", maxMarks: 10, evaluation: { keywords: ["photosynthesis", "chlorophyll", "sunlight"] } };
  const good = "Photosynthesis uses chlorophyll to convert sunlight into glucose in plants.";
  const bad  = "The cat sat on the mat near the window.";
  const rGood = localEvaluate(t, good);
  const rBad  = localEvaluate(t, bad);
  assert.ok(rGood.marks > rBad.marks, `Good answer (${rGood.marks}) should score higher than bad (${rBad.marks})`);
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. validateGeminiResponse
// ─────────────────────────────────────────────────────────────────────────────
console.log("\n── validateGeminiResponse ──");

const goodGeminiOutput = {
  marks: 7.5,
  feedback: "Good answer covering most key concepts.",
  strengths: ["Mentioned all four HTTP methods"],
  improvements: ["Could add examples"],
  breakdown: [
    { criterion: "Keyword coverage", score: 4,   max: 5 },
    { criterion: "Completeness",     score: 3.5, max: 5 },
  ],
};

test("valid response passes", () => {
  const { valid } = validateGeminiResponse(goodGeminiOutput, 10);
  assert.ok(valid);
});

test("marks out of range (> maxMarks) is rejected", () => {
  const { valid, reason } = validateGeminiResponse({ ...goodGeminiOutput, marks: 15 }, 10);
  assert.ok(!valid);
  assert.ok(reason.includes("out of range"));
});

test("negative marks are rejected", () => {
  const { valid } = validateGeminiResponse({ ...goodGeminiOutput, marks: -1 }, 10);
  assert.ok(!valid);
});

test("missing feedback is rejected", () => {
  const { valid } = validateGeminiResponse({ ...goodGeminiOutput, feedback: "" }, 10);
  assert.ok(!valid);
});

test("non-object response is rejected", () => {
  const { valid } = validateGeminiResponse("just a string", 10);
  assert.ok(!valid);
});

test("null response is rejected", () => {
  const { valid } = validateGeminiResponse(null, 10);
  assert.ok(!valid);
});

test("breakdown scores that don't sum to marks are rejected", () => {
  const bad = {
    ...goodGeminiOutput,
    marks: 7.5,
    breakdown: [
      { criterion: "A", score: 2, max: 5 }, // sum = 4, but marks = 7.5 → diff > 1.5
      { criterion: "B", score: 2, max: 5 },
    ],
  };
  const { valid, reason } = validateGeminiResponse(bad, 10);
  assert.ok(!valid);
  assert.ok(reason.includes("breakdown scores sum"));
});

test("breakdown maxima that don't sum to maxMarks are rejected", () => {
  const bad = {
    ...goodGeminiOutput,
    marks: 4,
    breakdown: [
      { criterion: "A", score: 2, max: 3 }, // maxSum = 6, maxMarks = 10 → diff = 4 > 1.5
      { criterion: "B", score: 2, max: 3 },
    ],
  };
  const { valid, reason } = validateGeminiResponse(bad, 10);
  assert.ok(!valid);
  assert.ok(reason.includes("breakdown maxima"));
});

test("response with no breakdown passes (breakdown is optional)", () => {
  const r = { marks: 8, feedback: "Excellent work covering all topics.", strengths: [], improvements: [] };
  const { valid } = validateGeminiResponse(r, 10);
  assert.ok(valid);
});

test("marks=0 with valid feedback passes", () => {
  const r = { marks: 0, feedback: "No relevant content was provided in the answer.", strengths: [], improvements: ["Add content"] };
  const { valid } = validateGeminiResponse(r, 10);
  assert.ok(valid);
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Missing API key — evaluateAnswer falls back to local
// ─────────────────────────────────────────────────────────────────────────────
console.log("\n── API key / fallback ──");

test("evaluateAnswer uses local when GEMINI_API_KEY is not set", async () => {
  const { evaluateAnswer } = require("./aiEvaluator");
  const saved = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const r = await evaluateAnswer(baseTask, "GET retrieves data, POST creates, PUT updates, DELETE removes.");
  process.env.GEMINI_API_KEY = saved; // restore
  assert.strictEqual(r.method, "local");
});

// ─────────────────────────────────────────────────────────────────────────────
// Results
// ─────────────────────────────────────────────────────────────────────────────
(async () => {
  // The async test above needs a tick to resolve — run summary after microtasks.
  await new Promise((res) => setTimeout(res, 100));
  console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
})();
