// Live Call Coach logic: session state, demo scripts, highlighting, speech-API detection.
// Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { callReducer, initialCallState, transcriptText, MAX_LINES, type CallState } from "./session.ts";
import { DEMO_SCRIPTS, getDemoScript } from "./demoScripts.ts";
import { highlightSegments } from "./highlight.ts";
import {
  describeRecognitionError,
  getRecognitionCtor,
  isIgnorableError,
  recognitionLanguages,
} from "./recognition.ts";
import { scoreText } from "../rules/score.ts";

const run = (actions: Parameters<typeof callReducer>[1][], from: CallState = initialCallState) =>
  actions.reduce(callReducer, from);

// --- Microphone support detection ---

test("no SpeechRecognition in the browser means no microphone mode", () => {
  assert.equal(getRecognitionCtor(undefined), null);
  assert.equal(getRecognitionCtor(null), null);
  assert.equal(getRecognitionCtor({}), null);
  assert.equal(getRecognitionCtor({ SpeechRecognition: "not a function" }), null);
});

test("standard and webkit-prefixed SpeechRecognition are both detected", () => {
  class Fake {}
  assert.equal(getRecognitionCtor({ SpeechRecognition: Fake }), Fake);
  assert.equal(getRecognitionCtor({ webkitSpeechRecognition: Fake }), Fake);
});

test("Indian English is tried first, then a fallback", () => {
  assert.deepEqual(recognitionLanguages(), ["en-IN", "en-US"]);
  assert.deepEqual(recognitionLanguages("en-GB"), ["en-IN", "en-GB", "en-US"]);
  assert.deepEqual(recognitionLanguages("hi-IN"), ["en-IN", "en-US"]);
  assert.deepEqual(recognitionLanguages("en-IN"), ["en-IN", "en-US"]);
  // Choosing English keeps the same order; choosing Hindi uses Hindi (India) only.
  assert.deepEqual(recognitionLanguages("en-GB", "en-IN"), ["en-IN", "en-GB", "en-US"]);
  assert.deepEqual(recognitionLanguages("en-GB", "hi-IN"), ["hi-IN"]);
  assert.deepEqual(recognitionLanguages(undefined, "hi-IN"), ["hi-IN"]);
});

test("recognition errors are explained in plain English", () => {
  assert.ok(isIgnorableError("no-speech"));
  assert.ok(!isIgnorableError("not-allowed"));
  assert.match(describeRecognitionError("not-allowed"), /permission/i);
  assert.match(describeRecognitionError("audio-capture"), /microphone/i);
  assert.ok(describeRecognitionError("something-new").length > 0);
});

// --- Start, stop, reset ---

test("start, hear words, stop, reset", () => {
  let s = run([{ type: "START_MIC" }]);
  assert.equal(s.source, "mic");
  assert.equal(s.running, true);

  s = run([{ type: "INTERIM", text: "hello pa" }, { type: "FINAL", text: "Hello Papa" }], s);
  assert.deepEqual(s.lines, ["Hello Papa"]);
  assert.equal(s.interim, "");

  s = run([{ type: "INTERIM", text: "send money" }, { type: "STOP" }], s);
  assert.equal(s.running, false);
  assert.deepEqual(s.lines, ["Hello Papa", "send money"], "interim words are kept on stop");

  // The browser may deliver the same words as final after Stop: not duplicated.
  s = callReducer(s, { type: "FINAL", text: "Send money" });
  assert.deepEqual(s.lines, ["Hello Papa", "send money"]);

  s = callReducer(s, { type: "RESET" });
  assert.deepEqual(s, initialCallState);
});

test("starting the microphone again keeps the words heard so far", () => {
  const s = run([{ type: "START_MIC" }, { type: "FINAL", text: "one" }, { type: "STOP" }, { type: "START_MIC" }]);
  assert.deepEqual(s.lines, ["one"]);
  assert.equal(s.running, true);
});

test("an error stops listening and shows a message", () => {
  const s = run([{ type: "START_MIC" }, { type: "INTERIM", text: "x" }, { type: "ERROR", message: "Blocked" }]);
  assert.equal(s.running, false);
  assert.equal(s.error, "Blocked");
  assert.equal(s.interim, "");
});

test("only the most recent lines are kept", () => {
  let s = callReducer(initialCallState, { type: "START_MIC" });
  for (let i = 0; i < MAX_LINES + 10; i++) s = callReducer(s, { type: "FINAL", text: `line ${i}` });
  assert.equal(s.lines.length, MAX_LINES);
  assert.equal(s.lines[s.lines.length - 1], `line ${MAX_LINES + 9}`);
});

// --- Demo mode ---

test("demo mode plays every line, then stops by itself", () => {
  for (const script of DEMO_SCRIPTS) {
    let s = callReducer(initialCallState, { type: "START_DEMO", id: script.id });
    assert.equal(s.source, "demo");
    for (let i = 1; i < script.lines.length; i++) s = callReducer(s, { type: "DEMO_NEXT" });
    assert.deepEqual(s.lines, [...script.lines]);
    assert.equal(s.running, false);
    assert.deepEqual(callReducer(s, { type: "DEMO_NEXT" }), s);
  }
});

test("microphone words are ignored during a demo", () => {
  const s = run([{ type: "START_DEMO", id: "family-en" }, { type: "FINAL", text: "noise" }, { type: "INTERIM", text: "x" }]);
  assert.equal(s.lines.length, 1);
  assert.equal(s.interim, "");
});

test("unknown demo id changes nothing", () => {
  assert.equal(callReducer(initialCallState, { type: "START_DEMO", id: "nope" }), initialCallState);
});

test("every demo ends CRITICAL, in English and Hinglish", () => {
  assert.ok(getDemoScript("family-en") && getDemoScript("family-hi"));
  for (const script of DEMO_SCRIPTS) {
    const r = scoreText(script.lines.join("\n"));
    assert.equal(r.riskLevel, "CRITICAL", script.id);
  }
  assert.ok(scoreText(getDemoScript("family-en")!.lines.join("\n")).flags.includes("ASK_FOR_CODE"));
  assert.ok(scoreText(getDemoScript("family-hi")!.lines.join("\n")).flags.includes("ASK_FOR_CODE"));
  assert.ok(scoreText(getDemoScript("digital-arrest")!.lines.join("\n")).flags.includes("DIGITAL_ARREST_PATTERN"));
});

test("risk rises as the demo call goes on", () => {
  const script = getDemoScript("family-hi")!;
  let s = callReducer(initialCallState, { type: "START_DEMO", id: script.id });
  const scores = [scoreText(transcriptText(s)).riskScore];
  while (s.running) {
    s = callReducer(s, { type: "DEMO_NEXT" });
    scores.push(scoreText(transcriptText(s)).riskScore);
  }
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] >= scores[i - 1], scores.join(","));
  assert.ok(scores[0] < 25 && scores[scores.length - 1] >= 75);
});

// --- Pasted text and scoring integration ---

test("pasted message is scored by the same engine", () => {
  const text = "Beta accident ho gaya, abhi paise bhejo. Kisi ko mat batana.";
  const r = scoreText(text);
  assert.equal(r.riskLevel, "CRITICAL");
  assert.ok(r.stages.includes("PAYMENT") && r.stages.includes("SECRECY"));
  assert.ok(r.indicators.every((i) => i.source === "RULE"));
});

test("transcript text includes the words still being recognised", () => {
  const s = run([{ type: "START_MIC" }, { type: "FINAL", text: "Papa" }, { type: "INTERIM", text: "send money now" }]);
  assert.equal(transcriptText(s), "Papa\nsend money now");
  assert.ok(scoreText(transcriptText(s)).stages.includes("PAYMENT"));
});

// --- Highlighting ---

test("highlighted segments rebuild the text exactly and mark the quotes", () => {
  const text = "Hello Mummy, abhi paise bhejo. Kisi ko mat batana.";
  const r = scoreText(text);
  const segs = highlightSegments(text, r.indicators);
  assert.equal(segs.map((s) => s.text).join(""), text);
  const marked = segs.filter((s) => s.stage).map((s) => s.text.toLowerCase());
  assert.ok(marked.some((t) => t.includes("paise bhejo")));
  assert.ok(marked.some((t) => t.includes("mat batana")));
});

test("overlapping quotes merge and take the higher-weight stage", () => {
  const segs = highlightSegments("abcdef", [
    { stage: "URGENCY", quote: "abcd", explanation: "", source: "RULE", severity: "MEDIUM" },
    { stage: "PAYMENT", quote: "cdef", explanation: "", source: "RULE", severity: "HIGH" },
  ]);
  assert.deepEqual(segs, [{ text: "abcdef", stage: "PAYMENT" }]);
});

test("no indicators means one plain segment; empty text means none", () => {
  assert.deepEqual(highlightSegments("hello", []), [{ text: "hello", stage: null }]);
  assert.deepEqual(highlightSegments("", []), []);
});

// --- provider segments in the call session ---

test("SEGMENT actions keep lines and the segment transcript in step, with stable ids", () => {
  const seg = (id: string, text: string, state: "partial" | "committed") =>
    ({ type: "SEGMENT", segment: { id, text, state, receivedAtMs: 1000, provider: "browser-speech" } }) as const;
  const s = run([{ type: "START_MIC" }, seg("a", "send mo", "partial"), seg("a", "send money now", "committed"), seg("b", "don't tell", "partial")]);
  assert.deepEqual(s.lines, ["send money now"]);
  assert.equal(s.interim, "don't tell");
  assert.deepEqual(s.transcript.committed.map((c) => c.id), ["a"]);
  assert.equal(s.transcript.partial?.id, "b");
  const stopped = callReducer(s, { type: "STOP" });
  assert.deepEqual(stopped.transcript.committed.map((c) => c.text), ["send money now", "don't tell"]);
  // The browser re-delivers the final for the words already kept at Stop: no duplicate.
  const late = callReducer(stopped, seg("b", "don't tell", "committed"));
  assert.equal(late.lines.length, 2);
  assert.equal(late.transcript.committed.length, 2);
});

test("CLEAR empties the words but keeps listening; demo lines carry their arrival time", () => {
  const listening = run([{ type: "START_MIC" }, { type: "FINAL", text: "hello" }]);
  const cleared = callReducer(listening, { type: "CLEAR" });
  assert.equal(cleared.running, true);
  assert.deepEqual(cleared.lines, []);
  assert.equal(cleared.transcript.committed.length, 0);
  const demo = run([{ type: "START_DEMO", id: DEMO_SCRIPTS[0].id }, { type: "DEMO_NEXT", atMs: 2800 }]);
  assert.deepEqual(demo.transcript.committed.map((c) => c.receivedAtMs), [0, 2800]);
});
