// Hindi (Devanagari) and Hinglish (romanised Hindi) scam phrases. Run with: npm test
// Devanagari examples are the kind of text browser speech recognition writes when set to Hindi (hi-IN).

import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreText } from "./score.ts";

const stagesOf = (text: string) => [...scoreText(text).stages].sort();
const has = (text: string, ...stages: string[]) => {
  const found = scoreText(text).stages;
  for (const s of stages) assert.ok(found.includes(s as never), `expected ${s} in "${text}", got ${found.join(",")}`);
};

// --- Fake police and digital arrest ---------------------------------------

test("Hindi: fake police digital arrest is CRITICAL and flagged", () => {
  const text =
    "मैं मुंबई पुलिस से इंस्पेक्टर बोल रहा हूँ। आपके नाम के पार्सल में ड्रग्स मिले हैं। आपको डिजिटल अरेस्ट किया जा रहा है। वीडियो कॉल मत काटना और किसी को मत बताना।";
  const r = scoreText(text);
  has(text, "AUTHORITY", "FEAR", "SECRECY");
  assert.ok(r.flags.includes("DIGITAL_ARREST_PATTERN"));
  assert.equal(r.riskLevel, "CRITICAL");
});

test("Hinglish: fake police digital arrest is CRITICAL and flagged", () => {
  const text =
    "Main police station se bol raha hoon. Aapke parcel mein drugs mile hain. Video call band mat karna, aapko giraftar kiya jayega.";
  const r = scoreText(text);
  has(text, "AUTHORITY", "FEAR", "SECRECY");
  assert.ok(r.flags.includes("DIGITAL_ARREST_PATTERN"));
  assert.equal(r.riskLevel, "CRITICAL");
});

test("Hindi: police threat with arrest words (with and without nukta) triggers the digital-arrest combo", () => {
  for (const word of ["गिरफ़्तार", "गिरफ्तार", "गिरफ़्तार"]) {
    const r = scoreText(`सीबीआई ऑफिसर बोल रहा हूँ, आपको ${word} किया जाएगा`);
    assert.ok(r.stages.includes("AUTHORITY"));
    assert.ok(r.stages.includes("FEAR"), word);
    assert.ok(r.flags.includes("DIGITAL_ARREST_PATTERN"), word);
  }
});

// --- Family emergency money requests ----------------------------------------

test("Hindi: family emergency money request asks for the Pehchaan code", () => {
  const text = "पापा, मेरा एक्सीडेंट हो गया है। मैं अस्पताल में हूँ। जल्दी पैसे भेजो, ये मेरा नया नंबर है।";
  const r = scoreText(text);
  assert.deepEqual(stagesOf(text), ["FEAR", "PAYMENT", "PRETEXT", "URGENCY"]);
  assert.ok(r.flags.includes("ASK_FOR_CODE"));
  assert.equal(r.riskLevel, "CRITICAL");
});

test("Hinglish: family emergency money request asks for the Pehchaan code", () => {
  const text = "Mummy, accident ho gaya hai. Hospital mein hoon. Abhi paise bhejo, ye mera naya number hai.";
  const r = scoreText(text);
  assert.deepEqual(stagesOf(text), ["FEAR", "PAYMENT", "PRETEXT", "URGENCY"]);
  assert.ok(r.flags.includes("ASK_FOR_CODE"));
  assert.equal(r.riskLevel, "CRITICAL");
});

test("Hindi and Hinglish: money verbs with different endings are recognised", () => {
  for (const text of [
    "पैसे भेजिए",
    "पैसे भेज दो",
    "रुपये ट्रांसफर कर दो",
    "पैसे खाते में डालो",
    "paise jaldi daalo",
    "paise jama karo",
  ]) {
    assert.ok(scoreText(text).stages.includes("PAYMENT"), text);
  }
});

// --- OTP / PIN requests -----------------------------------------------------

test("Hindi: OTP and PIN requests force at least HIGH", () => {
  for (const text of ["आपके फ़ोन पर जो ओटीपी आया है वो बताइए", "अपना यूपीआई पिन बताओ", "एनीडेस्क डाउनलोड कीजिए"]) {
    const r = scoreText(text);
    assert.ok(r.stages.includes("PAYMENT"), text);
    assert.ok(r.riskScore >= 50, text);
    assert.ok(r.riskLevel === "HIGH" || r.riskLevel === "CRITICAL", text);
  }
});

test("Hinglish: OTP and PIN requests force at least HIGH", () => {
  for (const text of ["OTP batao jaldi", "apna ATM pin bata do", "screen share karo"]) {
    const r = scoreText(text);
    assert.ok(r.riskLevel === "HIGH" || r.riskLevel === "CRITICAL", text);
  }
});

test("Hindi: a postal PIN code is not treated as a PIN request", () => {
  const r = scoreText("हमारे इलाके का पिन कोड 560001 है");
  assert.equal(r.riskLevel, "LOW");
});

// --- Secrecy and urgency ----------------------------------------------------

test("Hindi: secrecy and urgency", () => {
  has("किसी को भी मत बताना, फ़ोन मत काटना", "SECRECY");
  has("घर पर किसी को मत बताइए", "SECRECY");
  has("तुरंत करो, दस मिनट में", "URGENCY");
  has("फौरन", "URGENCY");
  has("फ़ौरन", "URGENCY");
  const r = scoreText("किसी को मत बताना और अभी पैसे भेजो");
  assert.ok(r.stages.includes("SECRECY") && r.stages.includes("PAYMENT") && r.stages.includes("URGENCY"));
  assert.equal(r.riskLevel, "CRITICAL"); // 25 + 30 + 15 + secrecy-payment combo 15
});

test("Hinglish: secrecy and urgency", () => {
  has("kisi ko bhi mat batana", "SECRECY");
  has("call mat katna", "SECRECY");
  has("phone cut mat karna", "SECRECY");
  has("jaldi karo, turant", "URGENCY");
});

// --- Bank impersonation -----------------------------------------------------

test("Hindi: bank impersonation with account-block threat and OTP", () => {
  const text = "मैं एसबीआई बैंक से बोल रहा हूँ। आपका केवाईसी अपडेट नहीं है, आपका अकाउंट बंद हो जाएगा। ओटीपी बताइए।";
  const r = scoreText(text);
  has(text, "AUTHORITY", "FEAR", "PAYMENT");
  assert.ok(r.riskLevel === "HIGH" || r.riskLevel === "CRITICAL");
});

test("Hinglish and English: bank impersonation", () => {
  for (const text of ["Main SBI bank se bol raha hoon", "I am calling from your bank", "aapka KYC update karna hai", "bank manager bol raha hoon"]) {
    assert.ok(scoreText(text).stages.includes("AUTHORITY"), text);
  }
  const r = scoreText("Calling from HDFC bank. Your account will be blocked. Share the OTP now.");
  assert.ok(r.stages.includes("AUTHORITY") && r.stages.includes("FEAR") && r.stages.includes("PAYMENT"));
  assert.ok(r.riskLevel === "HIGH" || r.riskLevel === "CRITICAL");
});

// --- Quotes, word edges and false positives -----------------------------------

test("Hindi: quoted evidence is copied exactly from the transcript", () => {
  const text = "बेटा बोल रहा हूँ, जल्दी पैसे भेजो";
  for (const i of scoreText(text).indicators) assert.ok(text.includes(i.quote), i.quote);
});

test("Hindi: words are matched whole, not inside longer words", () => {
  // "अभिनेता" (actor) contains "अभि" but not "अभी"; "पुलिसवाला" style compounds aside,
  // ordinary everyday Hindi should stay LOW.
  for (const text of ["मैं ठीक हूँ, रात को खाने के बाद बात करते हैं।", "आज मौसम अच्छा है", "वो एक अच्छा अभिनेता है"]) {
    assert.equal(scoreText(text).riskLevel, "LOW", text);
  }
});

test("existing English and Hinglish detection is unchanged", () => {
  assert.deepEqual(stagesOf("Please send money"), ["PAYMENT"]);
  assert.deepEqual(stagesOf("kisi ko mat batana"), ["SECRECY"]);
  assert.deepEqual(stagesOf("call mat karna"), ["SECRECY"]);
  assert.deepEqual(stagesOf("abhi jaldi turant"), ["URGENCY"]);
  assert.deepEqual(stagesOf("Hello, how are you? Dinner at 8."), []);
});
