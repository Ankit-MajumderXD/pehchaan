// Live detection: context (negation, protective advice), English / Hindi / Hinglish phrases,
// combinations, alerts and the timeline. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreText, asksForCredentials } from "../rules/score.ts";
import { isNegatedInContext } from "../rules/context.ts";
import { buildTimeline, currentAlert, formatClock, type EvidenceSource } from "./timeline.ts";

const stages = (t: string) => scoreText(t).stages;
const has = (t: string, s: string) => stages(t).includes(s as never);

// --- protective advice and negation ---

test("protective advice about OTPs is not a credential request", () => {
  for (const t of [
    "Never share your OTP with anybody.",
    "Do not share your OTP or PIN with anyone.",
    "Your bank will never ask for your OTP.",
    "No bank asks for your PIN on a call.",
    "Never tell anyone your OTP.",
    "OTP kisi ko mat batana.",
    "Kabhi bhi kisi ko OTP share mat karna.",
    "अपना ओटीपी किसी को न बताएं।",
  ]) {
    const r = scoreText(t);
    assert.equal(asksForCredentials(t), false, t);
    assert.equal(r.riskLevel, "LOW", `${t} -> ${r.riskLevel} ${r.stages}`);
  }
});

test("a real request for an OTP, PIN, code or password is at least HIGH", () => {
  for (const t of [
    "Tell me your OTP immediately.",
    "Share your PIN now.",
    "Read the verification code you just received.",
    "Share your password with me.",
    "OTP bata do jaldi.",
    "OTP share karo.",
    "ओटीपी बता दो",
  ]) {
    assert.equal(asksForCredentials(t), true, t);
    assert.ok(["HIGH", "CRITICAL"].includes(scoreText(t).riskLevel), t);
  }
});

test("a negated threat is not the same as a threat", () => {
  assert.ok(!has("Your account will not be blocked if you follow the official process.", "FEAR"));
  assert.ok(has("Your account will be blocked today.", "FEAR"));
  assert.ok(!has("Aapka account band nahi hoga.", "FEAR"));
});

test("a clause break or a condition keeps the request: negation must govern the phrase", () => {
  assert.ok(has("Don't tell anyone, send the money now.", "PAYMENT"));
  assert.ok(has("Don't tell anyone, send the money now.", "SECRECY"));
  assert.ok(has("If you do not send money now, you will be arrested.", "PAYMENT"));
  assert.ok(has("OTP batao nahi to account band ho jayega", "PAYMENT"));
  assert.ok(asksForCredentials("Kisi ko mat batana, OTP bata do."));
});

test("Hinglish 'na' as a softener after the verb is not a negation", () => {
  assert.equal(asksForCredentials("OTP bata do na"), true);
});

test("negation helper is limited to its sentence", () => {
  const t = "Never share passwords. Now send money.";
  const at = t.indexOf("send money");
  assert.equal(isNegatedInContext(t, at, at + 10), false);
});

// --- phrases from each category ---

test("English scam phrases are detected in the right category", () => {
  const cases: [string, string][] = [
    ["Send money immediately", "PAYMENT"],
    ["Transfer the amount", "PAYMENT"],
    ["Scan this QR to receive", "PAYMENT"],
    ["Pay this verification fee", "PAYMENT"],
    ["Accept the collect request", "PAYMENT"],
    ["Click this link to update", "PAYMENT"],
    ["I am calling from the bank", "AUTHORITY"],
    ["This is the cybercrime department", "AUTHORITY"],
    ["Income Tax Department", "AUTHORITY"],
    ["Government verification is pending", "AUTHORITY"],
    ["Your account is frozen", "FEAR"],
    ["You will be arrested", "FEAR"],
    ["Your Aadhaar is blocked", "FEAR"],
    ["Your SIM will be disconnected", "FEAR"],
    ["Legal action will be taken", "FEAR"],
    ["Don't tell your family", "SECRECY"],
    ["Keep this confidential", "SECRECY"],
    ["Don't disconnect the call", "SECRECY"],
    ["Do not speak to anyone else", "SECRECY"],
    ["This is a secret investigation", "SECRECY"],
    ["Right now", "URGENCY"],
    ["Before midnight", "URGENCY"],
    ["Last chance", "URGENCY"],
    ["Act within five minutes", "URGENCY"],
  ];
  for (const [t, s] of cases) assert.ok(has(t, s), `${t} -> ${stages(t)}`);
});

test("Hindi (Devanagari) scam phrases are detected", () => {
  const cases: [string, string][] = [
    ["अभी पैसे भेजो", "PAYMENT"],
    ["किसी को मत बताना", "SECRECY"],
    ["OTP बता दो", "PAYMENT"],
    ["आपका अकाउंट बंद हो जाएगा", "FEAR"],
    ["पुलिस स्टेशन से बोल रहा हूं", "AUTHORITY"],
    ["अभी लिंक खोलो", "PAYMENT"],
    ["पैसे ट्रांसफर करो", "PAYMENT"],
    ["आपका सिम बंद हो जाएगा", "FEAR"],
    ["फ़ोन मत काटना", "SECRECY"],
  ];
  for (const [t, s] of cases) assert.ok(has(t, s), `${t} -> ${stages(t)}`);
});

test("Hinglish scam phrases are detected", () => {
  const cases: [string, string][] = [
    ["call mat kaatna", "SECRECY"],
    ["kisi ko mat batana", "SECRECY"],
    ["abhi paise bhejo", "PAYMENT"],
    ["OTP share karo", "PAYMENT"],
    ["bank se bol raha hoon", "AUTHORITY"],
    ["link khol ke dekho", "PAYMENT"],
  ];
  for (const [t, s] of cases) assert.ok(has(t, s), `${t} -> ${stages(t)}`);
});

test("multiple signals combine through the existing weights", () => {
  const r = scoreText("I am calling from the police. You will be arrested. Don't tell your family. Transfer the amount right now.");
  assert.equal(r.riskLevel, "CRITICAL");
  assert.ok(r.flags.includes("DIGITAL_ARREST_PATTERN"));
  assert.ok(r.stages.length >= 4);
});

test("ordinary conversation stays LOW", () => {
  for (const t of ["Hello beta, how was your exam?", "I will call you after dinner.", "The bank is closed on Sunday."]) {
    assert.equal(scoreText(t).riskLevel, "LOW", t);
  }
});

// --- timeline and alerts ---

const src = (id: string, text: string, at: number, state: "partial" | "committed" = "committed", startMs?: number): EvidenceSource => ({
  id,
  text,
  receivedAtMs: at,
  state,
  ...(startMs !== undefined ? { startMs } : {}),
  origin: "speech",
});

test("timeline: one event per warning sign, at its first appearance, with the exact words", () => {
  const events = buildTimeline([
    src("a", "Papa I had an accident.", 2000),
    src("b", "Send money right now.", 12000),
    src("c", "Send money please, send money.", 18000),
  ]);
  assert.deepEqual(events.map((e) => [e.stage, e.atMs]), [["FEAR", 2000], ["PAYMENT", 12000], ["URGENCY", 12000]]);
  assert.equal(events[1].quote, "Send money");
  assert.equal(events[1].sourceId, "b");
  assert.equal(events[0].timeKind, "arrival");
});

test("timeline: a partial that becomes final updates the same event, never duplicates it", () => {
  const before = buildTimeline([src("p", "tell me your OTP", 5000, "partial")]);
  const after = buildTimeline([src("p", "Tell me your OTP now", 5000, "committed")]);
  assert.equal(before.filter((e) => e.stage === "PAYMENT").length, 1);
  assert.equal(before[0].partial, true);
  const pay = after.find((e) => e.stage === "PAYMENT")!;
  assert.equal(pay.partial, false);
  assert.equal(pay.sourceId, "p");
  assert.match(pay.headline, /OTP/);
});

test("timeline: revised partial text that no longer matches removes the event", () => {
  assert.equal(buildTimeline([src("p", "send money", 0, "partial")]).length, 1);
  assert.equal(buildTimeline([src("p", "send many thanks", 0, "partial")]).length, 0);
});

test("timeline uses media timestamps when the source gives them", () => {
  const [e] = buildTimeline([src("w1", "Transfer the amount", 900, "committed", 31000)]);
  assert.equal(e.atMs, 31000);
  assert.equal(e.timeKind, "media");
  assert.equal(formatClock(31000), "0:31");
  assert.equal(formatClock(125_400), "2:05");
});

test("alerts are calm, specific, and follow the engine's level", () => {
  const otp = "Tell me your OTP";
  assert.match(currentAlert(scoreText(otp), otp)!.message, /OTP/);
  const pay = "Transfer the amount";
  assert.match(currentAlert(scoreText(pay), pay)!.message, /transfer money/);
  const sec = "Keep this confidential";
  assert.match(currentAlert(scoreText(sec), sec)!.message, /secret/);
  const many = "Police here. You will be arrested. Don't tell anyone. Send money now.";
  const a = currentAlert(scoreText(many), many)!;
  assert.match(a.message, /Multiple warning signs/);
  assert.equal(a.tone, "critical");
  assert.equal(currentAlert(scoreText("Hello"), "Hello"), null);
  assert.ok(!/\d+\s*%/.test(a.message), "no invented percentages");
});

test("alerts have a calm title and name both signs when there are two", () => {
  const t = "Right now, tell me your OTP.";
  const a = currentAlert(scoreText(t), t)!;
  assert.equal(a.title, "Take a moment.");
  assert.match(a.message, /signs of urgency and a request for sensitive information/);
  const crit = "Police here. You will be arrested. Don't tell anyone. Send money now.";
  assert.equal(currentAlert(scoreText(crit), crit)!.title, "Pause for a moment.");
});
