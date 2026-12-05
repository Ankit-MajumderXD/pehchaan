// Run with: npm test (Node's built-in test runner, no extra dependencies).

import { test } from "node:test";
import assert from "node:assert/strict";
import { BASE_LIMITATION, COACH_ACTIONS, acceptAiEvidence, levelFor, normalise, scoreText } from "./score.ts";

const stagesOf = (text: string) => scoreText(text).stages;

test("empty and harmless text is LOW with score 0", () => {
  for (const text of ["", "   ", "Hello, how are you? Dinner at 8."]) {
    const r = scoreText(text);
    assert.equal(r.riskScore, 0);
    assert.equal(r.riskLevel, "LOW");
    assert.deepEqual(r.stages, []);
    assert.deepEqual(r.flags, []);
    assert.ok(r.coachAction.length > 0);
  }
});

test("each stage alone gets its fixed weight", () => {
  const cases: [string, string, number][] = [
    ["Please send money", "PAYMENT", 30],
    ["kisi ko mat batana", "SECRECY", 25],
    ["This is the police", "AUTHORITY", 20],
    ["I had an accident", "FEAR", 20],
    ["Do it right now", "URGENCY", 15],
    ["This is my new number", "PRETEXT", 10],
  ];
  for (const [text, stage, weight] of cases) {
    const r = scoreText(text);
    assert.deepEqual(r.stages, [stage], text);
    assert.equal(r.riskScore, weight, text);
  }
});

test("a stage is counted once even with many matches", () => {
  const r = scoreText("Send money now. Transfer money by UPI. Pay via GPay.");
  assert.equal(r.riskScore, 30);
  assert.ok(r.indicators.filter((i) => i.stage === "PAYMENT").length > 1);
});

test("Hinglish phrases are detected", () => {
  assert.deepEqual(stagesOf("jaldi paise bhej do"), ["PAYMENT", "URGENCY"]);
  assert.deepEqual(stagesOf("accident ho gaya"), ["FEAR"]);
  assert.deepEqual(stagesOf("papa ko call mat karna"), ["SECRECY"]);
  assert.deepEqual(stagesOf("police station se bol raha hoon"), ["AUTHORITY"]);
  assert.deepEqual(stagesOf("mera phone kharab hai, naya number hai"), ["PRETEXT"]);
  assert.deepEqual(stagesOf("turant karo"), ["URGENCY"]);
});

test("combo: SECRECY + PAYMENT adds 15", () => {
  const r = scoreText("Send money and don't tell anyone");
  assert.equal(r.riskScore, 30 + 25 + 15);
  assert.equal(r.riskLevel, "HIGH");
});

test("combo: AUTHORITY + arrest adds 20 and flags digital arrest", () => {
  const r = scoreText("This is the CBI. You are under arrest.");
  assert.equal(r.riskScore, 20 + 20 + 20); // AUTHORITY + FEAR(arrest) + combo
  assert.ok(r.flags.includes("DIGITAL_ARREST_PATTERN"));
});

test("combo: AUTHORITY + video call adds 20 and flags digital arrest", () => {
  const r = scoreText("Customs department. Join the video call.");
  assert.deepEqual(r.stages, ["AUTHORITY"]);
  assert.equal(r.riskScore, 40);
  assert.ok(r.flags.includes("DIGITAL_ARREST_PATTERN"));
});

test("AUTHORITY alone does not flag digital arrest", () => {
  const r = scoreText("Your courier parcel is waiting");
  assert.equal(r.riskScore, 20);
  assert.deepEqual(r.flags, []);
});

test("family claim + PAYMENT flags ASK_FOR_CODE; family alone does not", () => {
  assert.ok(scoreText("Papa, please send money").flags.includes("ASK_FOR_CODE"));
  assert.ok(scoreText("Mummy, paise bhejo").flags.includes("ASK_FOR_CODE"));
  assert.deepEqual(scoreText("Papa, I had an accident").flags, []);
});

test("score is capped at 100", () => {
  const r = scoreText(
    "Papa, accident ho gaya. Police station se bol raha hoon, arrest hoga. Abhi paise bhejo UPI se. Kisi ko mat batana. Naya number hai.",
  );
  assert.equal(r.stages.length, 6);
  assert.equal(r.riskScore, 100);
  assert.equal(r.riskLevel, "CRITICAL");
});

test("level boundaries", () => {
  assert.equal(levelFor(0), "LOW");
  assert.equal(levelFor(24), "LOW");
  assert.equal(levelFor(25), "MEDIUM");
  assert.equal(levelFor(49), "MEDIUM");
  assert.equal(levelFor(50), "HIGH");
  assert.equal(levelFor(74), "HIGH");
  assert.equal(levelFor(75), "CRITICAL");
  assert.equal(levelFor(100), "CRITICAL");
});

test("override: OTP, PIN or screen-share ask is at least HIGH", () => {
  for (const text of ["Tell me the OTP", "OTP batao", "What is your UPI PIN?", "Install AnyDesk", "Share your screen"]) {
    const r = scoreText(text);
    assert.equal(r.riskLevel, "HIGH", text);
    assert.equal(r.riskScore, 50, text);
  }
});

test("'pin code' (postal) is not a PIN ask", () => {
  const r = scoreText("My pin code is 560001");
  assert.equal(r.riskScore, 0);
});

test("'ED' matches only in capitals as a word", () => {
  assert.deepEqual(stagesOf("ED officer speaking"), ["AUTHORITY"]);
  assert.deepEqual(stagesOf("I edited the file. Ed says hi."), []);
});

test("override: failed Pehchaan code is CRITICAL", () => {
  const r = scoreText("", { verification: "FAILED" });
  assert.equal(r.riskLevel, "CRITICAL");
  assert.equal(r.riskScore, 75);
  assert.match(r.coachAction, /code was wrong/);
});

test("override: verified code never drops below MEDIUM", () => {
  const low = scoreText("Hi, it's me", { verification: "VERIFIED" });
  assert.equal(low.riskLevel, "MEDIUM");
  assert.equal(low.verification, "VERIFIED");
  const high = scoreText("Send money and don't tell anyone", { verification: "VERIFIED" });
  assert.equal(high.riskScore, 70); // verification does not lower the score
});

test("coach action comes from the highest-weight stage", () => {
  assert.equal(scoreText("Hurry, keep this a secret").coachAction, COACH_ACTIONS.SECRECY);
  assert.equal(scoreText("Police here, there was an accident").coachAction, COACH_ACTIONS.AUTHORITY);
  assert.equal(scoreText("New number, do it right now").coachAction, COACH_ACTIONS.URGENCY);
});

test("stages are ordered by weight", () => {
  assert.deepEqual(stagesOf("New number. Abhi. Accident. Don't tell anyone. Send money."), [
    "PAYMENT",
    "SECRECY",
    "FEAR",
    "URGENCY",
    "PRETEXT",
  ]);
});

test("rule quotes are verbatim, including curly apostrophes", () => {
  const text = "Please Don’t   tell anyone";
  const r = scoreText(text);
  const secrecy = r.indicators.find((i) => i.stage === "SECRECY");
  assert.ok(secrecy);
  assert.ok(text.includes(secrecy.quote));
  assert.equal(secrecy.source, "RULE");
  assert.equal(secrecy.severity, "HIGH");
});

test("patterns tolerate extra spaces and line breaks; optional spaces stay optional", () => {
  assert.deepEqual(stagesOf("kisi  ko\nmat   batana"), ["SECRECY"]);
  assert.deepEqual(stagesOf("send\n\nmoney"), ["PAYMENT"]);
  assert.equal(scoreText("open TeamViewer").riskScore, 50);
  assert.equal(scoreText("open team  viewer").riskScore, 50);
});

test("limitations always include the base line", () => {
  for (const r of [scoreText(""), scoreText("send money"), scoreText("x", { verification: "VERIFIED" })]) {
    assert.ok(r.limitations.includes(BASE_LIMITATION));
  }
});

test("AI evidence is kept only when its quote is in the text", () => {
  const text = "Beta, mujhe   bachalo, I need help";
  const kept = acceptAiEvidence(text, [
    { stage: "FEAR", quote: "MUJHE bachalo", explanation: "Distress plea." },
    { stage: "PAYMENT", quote: "send 50000", explanation: "Invented quote." },
    { stage: "MADE_UP", quote: "I need help", explanation: "Unknown stage." },
    { stage: "URGENCY", quote: "   ", explanation: "Empty quote." },
  ]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].stage, "FEAR");
  assert.equal(kept[0].source, "AI");
});

test("accepted AI evidence adds its stage; rejected evidence changes nothing", () => {
  const text = "Beta, mujhe bachalo";
  assert.equal(scoreText(text).riskScore, 0);
  const withAi = scoreText(text, { aiEvidence: [{ stage: "FEAR", quote: "mujhe bachalo", explanation: "Distress plea." }] });
  assert.equal(withAi.riskScore, 20);
  const fake = scoreText(text, { aiEvidence: [{ stage: "PAYMENT", quote: "transfer now", explanation: "Not in text." }] });
  assert.equal(fake.riskScore, 0);
});

test("AI cannot set the score through extra fields", () => {
  const evil = { stage: "URGENCY", quote: "nothing here", explanation: "x", riskScore: 100 } as unknown as {
    stage: string;
    quote: string;
    explanation: string;
  };
  assert.equal(scoreText("hello", { aiEvidence: [evil] }).riskScore, 0);
});

test("AI evidence duplicating a rule quote is not double-listed", () => {
  const r = scoreText("Send money", { aiEvidence: [{ stage: "PAYMENT", quote: "send  MONEY", explanation: "dup" }] });
  assert.equal(r.indicators.length, 1);
});

test("normalise lowercases and collapses whitespace", () => {
  assert.equal(normalise("  Don’t \n\t TELL  "), "don't tell");
});

test("very long input does not throw", () => {
  const r = scoreText("abhi ".repeat(20000));
  assert.equal(r.riskScore, 15);
});
