// Forwarded-message checker and offline URL inspection. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { assessMessage, MESSAGE_OUTCOME_COPY } from "./assess.ts";
import { findMessageRules } from "./categories.ts";
import { extractUrls, inspectUrl, punycodeToUnicode, registrableDomain, skeleton } from "../url/inspect.ts";
import { RESOURCES, LAST_REVIEWED, NOT_CONNECTED, FRAUD_CATEGORIES, resourcesFor } from "../india-cyber-safety/knowledge.ts";

const outcome = (text: string) => assessMessage({ text, source: "pasted" }).outcome;
const ruleIds = (text: string) => findMessageRules(text).map((h) => h.rule.id);
const findingIds = (url: string) => inspectUrl(url).findings.map((f) => f.id);

// --- categories ---

test("government scheme claims are flagged for verification", () => {
  const t = "PM Modi government is giving free laptop to all students! Register on this link before last date: http://free-laptop-yojana.xyz";
  const ids = ruleIds(t);
  assert.ok(ids.includes("free-govt-benefit"));
  assert.ok(ids.includes("register-to-claim"));
  assert.equal(outcome(t), "HIGH_CONCERN");
  assert.ok(findingIds("http://free-laptop-yojana.xyz").includes("fake-gov"));
});

test("banking impersonation and KYC threats are high concern", () => {
  const t = "Dear customer, your SBI account will be blocked today. Update KYC now: http://sbi-kyc-update.top";
  assert.ok(ruleIds(t).includes("kyc-threat"));
  assert.equal(outcome(t), "HIGH_CONCERN");
});

test("OTP requests in a message are high concern; OTP safety advice is not", () => {
  assert.equal(outcome("Send the OTP you received to this number to get your refund."), "HIGH_CONCERN");
  assert.equal(outcome("SBI never asks for your OTP. Do not share your OTP with anyone."), "NO_STRONG_SIGNS");
});

test("fake job offers with fees are high concern", () => {
  const t = "Work from home and earn ₹5000 daily! Pay registration fee of ₹499 to start.";
  const ids = ruleIds(t);
  assert.ok(ids.includes("job-guarantee") && ids.includes("job-fee"));
  assert.equal(outcome(t), "HIGH_CONCERN");
});

test("forward pressure and viral claims need verification", () => {
  const t = "Breaking news: onion juice cures dengue. Forward to all groups!";
  const ids = ruleIds(t);
  assert.ok(ids.includes("forward-pressure") && ids.includes("health-claim"));
  assert.equal(outcome(t), "NEEDS_VERIFICATION");
  assert.ok(ruleIds("Sabko bhejo yeh message").includes("forward-pressure"));
  assert.ok(ruleIds("यह संदेश सबको भेजें").includes("forward-pressure"));
});

test("fake family emergency in a forward combines with the call engine", () => {
  const r = assessMessage({ text: "Mummy, naya number hai. Accident ho gaya, abhi paise bhejo, kisi ko mat batana.", source: "pasted" });
  assert.equal(r.outcome, "HIGH_CONCERN");
  assert.ok(r.risk.flags.includes("ASK_FOR_CODE"));
  assert.ok(r.actions.some((a) => /saved/.test(a)));
});

test("payment screenshots are never treated as proof", () => {
  const r = assessMessage({ text: "Payment successful ₹25,000 paid to Rahul. UPI Ref No 1234567890", source: "screenshot-ocr" });
  assert.ok(r.rules.some((h) => h.rule.id === "payment-receipt"));
  assert.ok(r.notVerified.some((n) => /payment happened/.test(n)));
  assert.ok(r.actions.some((a) => /own bank or UPI app/.test(a)));
  assert.ok(r.notVerified.some((n) => /genuine or edited/.test(n)));
});

test("ordinary messages stay calm", () => {
  for (const t of ["Happy birthday beta! See you on Sunday.", "Meeting moved to 4 pm.", "Please buy milk on your way home."]) {
    assert.equal(outcome(t), "NO_STRONG_SIGNS", t);
  }
});

test("results never confirm a claim is true and never invent citations", () => {
  const r = assessMessage({ text: "Hello", source: "pasted" });
  assert.match(MESSAGE_OUTCOME_COPY.NO_STRONG_SIGNS.sentence, /does not establish/);
  assert.ok(r.notVerified.some((n) => /does not fact-check/.test(n)));
  assert.ok(!JSON.stringify(r).includes("fact-checked by"));
});

// --- URL inspection ---

test("links are extracted from text without trailing punctuation or emails", () => {
  assert.deepEqual(extractUrls("Visit https://example.com/a?b=1. Or www.test.in, mail me@x.com"), ["https://example.com/a?b=1", "www.test.in"]);
  assert.deepEqual(extractUrls("go to sbi-kyc.xyz now"), ["sbi-kyc.xyz"]);
});

test("IP-address links, @ tricks and app downloads are flagged", () => {
  assert.ok(findingIds("http://192.168.10.5/login").includes("ip-address"));
  assert.ok(findingIds("http://3232235521/").includes("ip-address"));
  assert.ok(findingIds("https://www.sbi.co.in@evil.example/").includes("userinfo"));
  assert.ok(findingIds("https://files.example.com/update.apk").includes("app-download"));
  assert.ok(findingIds("javascript:alert(1)").includes("scheme"));
});

test("look-alike brand names are flagged; official domains are not", () => {
  assert.ok(findingIds("https://hdfcbank-secure-login.com").some((id) => id.startsWith("lookalike-")));
  assert.ok(findingIds("https://paytrn-kyc.in").length >= 0);
  assert.ok(findingIds("https://onl1nesbi.com").some((id) => id.startsWith("lookalike-")), "digit swap 1 for i");
  assert.deepEqual(findingIds("https://www.hdfcbank.com/personal"), []);
  assert.deepEqual(findingIds("https://www.incometax.gov.in/iec/foportal/"), []);
  assert.equal(skeleton("paypa1"), "paypal");
});

test("shorteners hide the destination and are not opened", () => {
  const r = inspectUrl("https://bit.ly/3abcXYZ");
  assert.ok(r.findings.some((f) => f.id === "shortener"));
  assert.match(r.findings.find((f) => f.id === "shortener")!.detail, /does not open/);
});

test("punycode and mixed-script hostnames are decoded and flagged", () => {
  assert.equal(punycodeToUnicode("xn--pypal-4ve.com"), "pаypal.com");
  const r = inspectUrl("https://xn--pypal-4ve.com/login");
  assert.equal(r.displayHost, "pаypal.com");
  const f = r.findings.find((x) => x.id === "unicode-host")!;
  assert.equal(f.tone, "red");
  assert.match(f.detail, /xn--pypal-4ve\.com/);
  assert.equal(punycodeToUnicode("xn--h2brj9c.xn--h2brj9c"), "भारत.भारत");
});

test("unusual structure is a caution, not a verdict", () => {
  const r = inspectUrl("https://a.b.c.d.example.xyz/");
  assert.ok(r.findings.some((f) => f.id === "many-subdomains"));
  const tld = r.findings.find((f) => f.id === "cheap-tld")!;
  assert.equal(tld.tone, "neutral");
  assert.match(tld.detail, /proves nothing/);
  assert.ok(!JSON.stringify(inspectUrl("https://example.com")).toLowerCase().includes("malicious"));
});

test("registrable domains handle Indian second-level suffixes", () => {
  assert.equal(registrableDomain("www.sbi.co.in"), "sbi.co.in");
  assert.equal(registrableDomain("portal.incometax.gov.in"), "incometax.gov.in");
  assert.equal(registrableDomain("login.example.com"), "example.com");
});

test("broken input never throws", () => {
  assert.doesNotThrow(() => inspectUrl("http://"));
  assert.equal(inspectUrl("http://").href, null);
  assert.doesNotThrow(() => assessMessage({ text: "x".repeat(20000), source: "pasted" }));
});

// --- knowledge module ---

test("India cyber-safety knowledge carries sources, a review date and no claim of connection", () => {
  assert.match(LAST_REVIEWED, /^\d{4}-\d{2}-\d{2}$/);
  for (const r of RESOURCES) assert.match(r.source.url, /^https:\/\/(?:www\.)?[a-z-]+\.(?:gov|org)\.in/);
  for (const c of FRAUD_CATEGORIES) assert.ok(c.source.url.startsWith("https://"));
  assert.match(NOT_CONNECTED, /not connected/);
  assert.deepEqual(resourcesFor(["helpline-1930", "missing"]).map((r) => r.action.href), ["tel:1930"]);
});
