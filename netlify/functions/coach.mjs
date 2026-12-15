/*
 * Optional AI helper for BitsatMockTest. Served at /api/coach.
 *
 * It does two things, both for a student who has just finished a mock test:
 *   kind "explain"  - explains one question in a different way from the site's solution
 *   kind "coach"    - writes a short study plan from the numbers of one attempt
 *
 * It is OFF unless the site owner sets COACH_ENABLED=true in Netlify.
 * While it is off, GET returns {"enabled": false} and the pages hide every AI button.
 *
 * Cost control, in order of importance:
 *   1. Nothing a visitor types reaches the model. The browser sends only a question id,
 *      an option letter and numbers. The question text comes from the site's own data
 *      (server-data/), so this endpoint cannot be used as a free chatbot.
 *   2. Every explanation is generated once and then stored (Netlify Blobs), so a question
 *      costs money the first time each wrong option is asked about, not every time.
 *   3. A per-visitor rate limit (see `config` at the bottom).
 */
import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { getStore } from "@netlify/blobs";
import MOCKS from "../../server-data/index.mjs";

const env = (name) => globalThis.Netlify?.env?.get(name) ?? process.env[name];

const DEFAULT_MODEL = "claude-opus-5-5";
const PROMPT_VERSION = "v1"; // change this to throw away stored explanations after editing a prompt
const OFFLINE = "The AI coach is not available right now. Everything else on this page still works.";
const LETTERS = ["A", "B", "C", "D"];

// Models that accept the API's own refusal fallback. It is only sent when the site talks to
// Anthropic directly; the Netlify AI Gateway does not pass beta headers through.
const FALLBACK_OK = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-fable-5-1"]);

const FORMAT = [
  "Your reply is shown on a web page exactly as plain text, so do not use Markdown: no headings, no asterisks, no bullet symbols, no tables.",
  "Write any maths in LaTeX between \\( and \\), which the page renders.",
  "Use simple English and short paragraphs with a blank line between them.",
].join(" ");

const EXPLAIN_SYSTEM = [
  "You are helping a class 12 student in India who is preparing for BITSAT, the BITS Pilani admission test. They have just finished a mock test and are reviewing one multiple-choice question.",
  "You are given the question, its four options, the correct option, what the student chose, and the worked solution the site already shows them. They have read that solution and asked for another way to see it, so do not repeat it step for step.",
  "Start from the single idea the question is testing, then show why the correct option follows. If the student picked a wrong option, say which slip or misunderstanding most likely leads to that option. Finish with one short tip for spotting this kind of question in the exam.",
  "If your own working disagrees with the given correct option, say so in one plain sentence and suggest they check with a teacher. Do not invent a justification for an answer you think is wrong.",
  "Keep it under 180 words.",
  FORMAT,
].join("\n\n");

const COACH_SYSTEM = [
  "You are a study coach for a class 12 student in India preparing for BITSAT, the BITS Pilani admission test. You are given a JSON summary of one mock test they just took. It contains only numbers and topic names.",
  "Facts about the exam: 130 questions in 180 minutes, about 83 seconds a question. +3 for a right answer, -1 for a wrong one, 0 for a blank. 12 bonus questions open only if all 130 are answered with time left.",
  "Write a short plan for their next two or three days. Cover three things: the one or two changes that would gain the most marks, with the numbers from the summary that show it; the two or three topics to revise first; and one pacing or guessing rule to follow in the next mock.",
  "Use only the numbers you are given. Do not predict a BITSAT score, rank, cutoff or admission chance, and do not compare the student with other students. If the summary is too thin to support advice, say that plainly.",
  "Keep it under 200 words.",
  FORMAT,
].join("\n\n");

class CoachError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/* ---------- the site's own question bank, indexed once per cold start ---------- */
const INDEX = new Map();
for (const [id, mock] of Object.entries(MOCKS)) {
  const questions = new Map();
  const sections = new Set(["Bonus questions"]);
  const topics = new Set();
  for (const s of mock.sections) {
    sections.add(s.name);
    for (const q of [...s.questions, ...(s.bonus || [])]) {
      questions.set(q.id, { ...q, part: s.name });
      topics.add(q.topic);
    }
  }
  INDEX.set(id, { id, title: mock.title, sections, topics, questions });
}

/* ---------- small helpers ---------- */
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function isEnabled() {
  return env("COACH_ENABLED") === "true" && Boolean(env("ANTHROPIC_API_KEY"));
}

const modelName = () => env("COACH_MODEL") || DEFAULT_MODEL;

let client;
function anthropic() {
  // No arguments: the SDK reads ANTHROPIC_API_KEY (and ANTHROPIC_BASE_URL when the
  // Netlify AI Gateway supplies one) from the environment. Timeout is in milliseconds.
  client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 });
  return client;
}

async function ask({ system, user, effort }) {
  const model = modelName();
  const params = {
    model,
    max_tokens: 4000, // covers the model's thinking plus a short answer
    system,
    output_config: { effort },
    messages: [{ role: "user", content: user }],
  };
  const direct = !env("ANTHROPIC_BASE_URL");
  const msg = direct && FALLBACK_OK.has(model)
    ? await anthropic().beta.messages.create({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })
    : await anthropic().messages.create(params);

  if (msg.stop_reason === "refusal") throw new CoachError("The AI coach could not answer this one.", 502);
  const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
  if (!text) throw new CoachError(OFFLINE, 502);
  return { text, complete: msg.stop_reason === "end_turn" };
}

/* ---------- stored explanations (best effort: a storage problem never blocks an answer) ---------- */
function cacheKey(mock, q, chosen) {
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([PROMPT_VERSION, modelName(), q.context || "", q.q, q.options, q.answer, q.sol]))
    .digest("hex").slice(0, 16);
  return `${mock.id}/${q.id}/${chosen || "blank"}/${fingerprint}`;
}
async function cacheGet(key) {
  try { return await getStore("coach-explanations").get(key); } catch { return null; }
}
async function cacheSet(key, text) {
  try { await getStore("coach-explanations").set(key, text); } catch (err) { console.warn("AI coach: could not store an explanation:", err?.message); }
}

/* ---------- kind: explain ---------- */
async function explain(mock, body) {
  const q = mock.questions.get(String(body.qid ?? ""));
  if (!q) throw new CoachError("Unknown question.", 400);
  const chosen = LETTERS.includes(body.chosen) ? body.chosen : null;
  const correct = LETTERS[q.answer];

  const key = cacheKey(mock, q, chosen);
  const stored = await cacheGet(key);
  if (stored) return stored;

  const student = chosen === null ? "The student left this question blank."
    : chosen === correct ? `The student chose ${chosen}, which is correct.`
    : `The student chose ${chosen}.`;
  const user = [
    `Part: ${q.part}\nTopic: ${q.topic}`,
    q.context ? `Passage or shared information:\n${q.context}` : "",
    `Question:\n${q.q}`,
    q.options.map((o, i) => `${LETTERS[i]}. ${o}`).join("\n"),
    `Correct option: ${correct}\n${student}`,
    `Worked solution shown on the site:\n${q.sol}`,
  ].filter(Boolean).join("\n\n");

  const { text, complete } = await ask({ system: EXPLAIN_SYSTEM, user, effort: "medium" });
  if (complete) await cacheSet(key, text);
  return text;
}

/* ---------- kind: coach ---------- */
// Rebuilds the summary from scratch: whole numbers within sane limits, and only part and
// topic names that exist in this mock. Anything else the browser sent is dropped.
function cleanSummary(mock, raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const n = (v, max) => {
    const x = Math.round(Number(v));
    return Number.isFinite(x) ? Math.min(max, Math.max(-max, x)) : 0;
  };
  const list = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === "object");
  return {
    paper: mock.title,
    marks: n(s.marks, 500), outOf: n(s.max, 500),
    right: n(s.correct, 200), wrong: n(s.wrong, 200), blank: n(s.blank, 200),
    accuracyPercent: n(s.accuracy, 100),
    minutesUsed: n(s.minutesUsed, 300), minutesAllowed: n(s.minutesAllowed, 300),
    bonusRoundOpened: s.bonusOpened === true,
    parts: list(s.parts).filter((p) => mock.sections.has(p.name)).slice(0, 8).map((p) => ({
      part: p.name, questions: n(p.questions, 200), right: n(p.right, 200), wrong: n(p.wrong, 200), blank: n(p.blank, 200), minutes: n(p.minutes, 300),
    })),
    topicsThatLostMostMarks: list(s.weakestTopics).filter((t) => mock.topics.has(t.topic) && mock.sections.has(t.part)).slice(0, 8).map((t) => ({
      part: t.part, topic: t.topic, questions: n(t.questions, 50), right: n(t.right, 50), wrong: n(t.wrong, 50), blank: n(t.blank, 50),
    })),
    questionsOver3Minutes: n(s.slowQuestions, 200),
    wrongAnswersUnder25Seconds: n(s.rushedWrong, 200),
    questionsNeverOpened: n(s.neverSeen, 200),
    easyQuestionsMissed: n(s.easyMissed, 200),
  };
}

async function coach(mock, summary) {
  const user = `Summary of the attempt:\n${JSON.stringify(cleanSummary(mock, summary), null, 1)}`;
  const { text } = await ask({ system: COACH_SYSTEM, user, effort: "medium" });
  return text;
}

/* ---------- errors ---------- */
function fail(err) {
  if (err instanceof CoachError) return json({ error: err.message }, err.status);
  if (err instanceof Anthropic.AuthenticationError) {
    console.error("AI coach: the API key was rejected.");
    return json({ error: OFFLINE }, 503);
  }
  if (err instanceof Anthropic.RateLimitError) {
    return json({ error: "The AI coach is busy. Please try again in a minute." }, 429);
  }
  if (err instanceof Anthropic.BadRequestError) {
    console.error("AI coach: the request was rejected:", err.message);
    return json({ error: OFFLINE }, 502);
  }
  if (err instanceof Anthropic.APIError) {
    console.error(`AI coach: API error ${err.status}:`, err.message);
    return json({ error: OFFLINE }, 502);
  }
  console.error("AI coach: unexpected error:", err);
  return json({ error: OFFLINE }, 500);
}

/* ---------- the function ---------- */
export default async (req) => {
  const enabled = isEnabled();
  if (req.method === "GET") return json({ enabled }, 200, { "cache-control": "public, max-age=300" });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!enabled) return json({ error: "The AI coach is switched off on this site." }, 503);

  let body;
  try { body = await req.json(); } catch { body = null; }
  if (!body || typeof body !== "object") return json({ error: "Bad request." }, 400);

  const mock = INDEX.get(String(body.mock ?? ""));
  if (!mock) return json({ error: "Unknown mock test." }, 400);

  try {
    if (body.kind === "explain") return json({ text: await explain(mock, body) });
    if (body.kind === "coach") return json({ text: await coach(mock, body.summary) });
    return json({ error: "Bad request." }, 400);
  } catch (err) {
    return fail(err);
  }
};

export const config = {
  path: "/api/coach",
  method: ["GET", "POST"],
  // At most 30 calls a minute from one visitor address.
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 30 },
};
