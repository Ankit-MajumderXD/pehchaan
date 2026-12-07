// Draft assistance email for the Get help page. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_INCIDENT } from "./summary.ts";
import {
  EMPTY_SENDER,
  RECIPIENT_GUIDANCE,
  STORY_MAX,
  buildAssistanceEmail,
  cleanStory,
  emailAsText,
  mailtoHref,
  redactSecrets,
} from "./email.ts";

const AT = new Date(2026, 11, 5, 11, 7);
const FIELDS = { amount: "50000", paidTo: "fraudster@okbank", reference: "UTR 412345678901", time: "2026-12-05T10:30", callerNumber: "+91 90000 00000" };
const SENDER = { name: "Asha Verma", phone: "98765 43210", bank: "State Bank of India", story: "A man called saying he was from the bank.\nHe said my account would be blocked.", complaintNumber: "31512250012345" };

test("cyber cell email has a clear subject, every detail, the story and a signature", () => {
  const d = buildAssistanceEmail(FIELDS, SENDER, AT, "cyber-cell");
  assert.equal(d.subject, "Request for assistance: online financial fraud of ₹50,000 on 5 Dec 2026, 10:30");
  for (const part of [
    "Dear Sir/Madam,",
    "- Amount transferred: ₹50,000",
    "- Paid to (UPI ID / bank account): fraudster@okbank",
    "- Transaction reference (UTR / ref no.): UTR 412345678901",
    "- Suspected fraudster's phone number: +91 90000 00000",
    "- My bank: State Bank of India",
    "- Complaint / acknowledgement number (1930 or cybercrime.gov.in): 31512250012345",
    "What happened:\nA man called saying he was from the bank.\nHe said my account would be blocked.",
    "freeze or hold the money",
    "Asha Verma\nPhone: 98765 43210",
  ]) {
    assert.ok(d.body.includes(part), part);
  }
});

test("bank email asks to block the transaction and names the bank", () => {
  const d = buildAssistanceEmail(FIELDS, SENDER, AT, "bank");
  assert.equal(d.subject, "Urgent: unauthorised transaction of ₹50,000 on 5 Dec 2026, 10:30, request to block and hold funds");
  assert.match(d.body, /^Dear Customer Care \/ Fraud Team \(State Bank of India\),/);
  assert.match(d.body, /Block or reverse the transaction/);
  assert.ok(!d.body.includes("- My bank:"), "the bank is not told its own name as a detail");
});

test("an empty form still makes a usable draft with clear placeholders", () => {
  const d = buildAssistanceEmail(EMPTY_INCIDENT, EMPTY_SENDER, AT, "cyber-cell");
  assert.equal(d.subject, "Request for assistance: online financial fraud");
  assert.equal(d.body.match(/Not known/g)?.length, 5);
  assert.ok(d.body.includes("[Your name]") && d.body.includes("[Your phone number]"));
  assert.ok(!d.body.includes("What happened:"));
});

test("the draft never asks for OTP, PIN, password or card number", () => {
  for (const r of ["cyber-cell", "bank"] as const) {
    const text = emailAsText(buildAssistanceEmail(EMPTY_INCIDENT, EMPTY_SENDER, AT, r)).toLowerCase();
    for (const word of ["otp", " pin", "password", "cvv", "card number"]) assert.ok(!text.includes(word), `${r}: ${word}`);
  }
});

test("secrets typed by mistake are removed from the draft", () => {
  assert.equal(redactSecrets("my OTP is 482913 sorry"), "my OTP is [removed] sorry");
  assert.equal(redactSecrets("PIN: 4321"), "PIN: [removed]");
  assert.equal(redactSecrets("card 4111 1111 1111 1111 used"), "card [card number removed] used");
  const d = buildAssistanceEmail(FIELDS, { ...SENDER, story: "I told him my OTP 482913 and my card 4111111111111111." }, AT, "cyber-cell");
  assert.ok(!d.body.includes("482913") && !d.body.includes("4111111111111111"));
  // Ordinary numbers (UTR, phone) are kept.
  assert.ok(d.body.includes("UTR 412345678901") && d.body.includes("+91 90000 00000"));
});

test("the story is cleaned and length-limited; fields cannot inject extra lines", () => {
  assert.equal(cleanStory("a\u0007b\n\n\n\nc   d"), "a b\n\nc d");
  assert.equal(cleanStory("x".repeat(STORY_MAX + 100)).length, STORY_MAX);
  const d = buildAssistanceEmail({ ...EMPTY_INCIDENT, paidTo: "evil\nAmount transferred: ₹1" }, EMPTY_SENDER, AT, "cyber-cell");
  assert.equal(d.body.split("\n").filter((l) => l.startsWith("- Amount transferred")).length, 1);
});

test("mailto link opens the email app with subject and body, and no recipient chosen for the person", () => {
  const d = buildAssistanceEmail(FIELDS, SENDER, AT, "cyber-cell");
  const href = mailtoHref(d);
  assert.ok(href.startsWith("mailto:?subject="));
  assert.equal(decodeURIComponent(href.split("subject=")[1].split("&body=")[0]), d.subject);
  assert.equal(decodeURIComponent(href.split("&body=")[1]), d.body);
  assert.ok(emailAsText(d).startsWith(`Subject: ${d.subject}\n\n`));
});

test("guidance tells people where to send it without inventing addresses", () => {
  for (const g of Object.values(RECIPIENT_GUIDANCE)) assert.ok(!/@/.test(g.where), "no made-up email address");
  assert.match(RECIPIENT_GUIDANCE["cyber-cell"].where, /cybercrime\.gov\.in/);
  assert.match(RECIPIENT_GUIDANCE.bank.where, /Never use an address sent to you/);
});

test("card detection uses real card lengths and the Luhn check", async () => {
  const { passesLuhn } = await import("./email.ts");
  assert.equal(passesLuhn("4111111111111111"), true);
  assert.equal(passesLuhn("4111111111111112"), false);
  assert.equal(redactSecrets("ack 31512250012345"), "ack 31512250012345", "14-digit complaint numbers are kept");
  assert.equal(redactSecrets("4111-1111-1111-1111"), "[card number removed]");
});
