// Incident summary for the Get help page. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_INCIDENT,
  FIELD_MAX,
  buildIncidentSummary,
  cleanField,
  formatAmount,
  formatTime,
  hasAnyDetail,
} from "./summary.ts";

const AT = new Date(2026, 11, 5, 11, 7);

test("full summary has every field on its own line", () => {
  const s = buildIncidentSummary(
    {
      amount: "50000",
      paidTo: "fraudster@okbank",
      reference: "UTR 412345678901",
      time: "2026-12-05T10:30",
      callerNumber: "+91 90000 00000",
    },
    AT,
  );
  assert.equal(
    s,
    [
      "CYBER FRAUD INCIDENT SUMMARY",
      "Prepared by the victim on 5 Dec 2026, 11:07 (local time)",
      "",
      "Amount transferred: ₹50,000",
      "Paid to (UPI ID / bank account): fraudster@okbank",
      "Transaction reference (UTR / ref no.): UTR 412345678901",
      "Approximate time of transaction: 5 Dec 2026, 10:30",
      "Suspected caller's number: +91 90000 00000",
      "",
      "I request that this transaction be blocked and the money held.",
      "Screenshots, messages and transaction records are kept as evidence.",
    ].join("\n"),
  );
});

test("empty fields say 'Not known'", () => {
  const s = buildIncidentSummary(EMPTY_INCIDENT, AT);
  assert.equal(s.match(/Not known/g)?.length, 5);
  assert.equal(hasAnyDetail(EMPTY_INCIDENT), false);
  assert.equal(hasAnyDetail({ ...EMPTY_INCIDENT, amount: " 5 " }), true);
  assert.equal(hasAnyDetail({ ...EMPTY_INCIDENT, amount: "   " }), false);
});

test("amounts use Indian grouping; other text is kept", () => {
  assert.equal(formatAmount("150000"), "₹1,50,000");
  assert.equal(formatAmount("Rs 2,500.5"), "₹2,500.50");
  assert.equal(formatAmount("₹ 999"), "₹999");
  assert.equal(formatAmount("about 20 thousand"), "about 20 thousand");
  assert.equal(formatAmount(""), "Not known");
});

test("time from the date picker is written out; free text is kept", () => {
  assert.equal(formatTime("2026-12-05T09:05"), "5 Dec 2026, 09:05");
  assert.equal(formatTime("around 10 am today"), "around 10 am today");
  assert.equal(formatTime(""), "Not known");
});

test("fields are single-line and length-limited", () => {
  assert.equal(cleanField("a\nb\r\n\tc"), "a b c");
  assert.equal(cleanField("x".repeat(500)).length, FIELD_MAX);
  const s = buildIncidentSummary({ ...EMPTY_INCIDENT, paidTo: "evil\nAmount transferred: ₹1" }, AT);
  assert.equal(s.split("\n").filter((l) => l.startsWith("Amount transferred")).length, 1);
});

test("summary never asks for OTP, PIN, password or card number", () => {
  const s = buildIncidentSummary(EMPTY_INCIDENT, AT).toLowerCase();
  for (const word of ["otp", "pin", "password", "cvv", "card number"]) assert.ok(!s.includes(word), word);
});
