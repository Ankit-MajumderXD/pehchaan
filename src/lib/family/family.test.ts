// Pehchaan Family Code: crypto, pairing, storage and risk integration. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  SECRET_BYTES,
  WINDOW_MS,
  cleanCodeInput,
  codeForWindow,
  fromBase64Url,
  generateCode,
  generateSecret,
  isValidSecret,
  memberIdFor,
  secondsRemaining,
  toBase64Url,
  truncate,
  verifyCode,
  windowFor,
} from "./code.ts";
import {
  encodePairing,
  joinPayloadFromHash,
  pairingLink,
  parsePairing,
  payloadFromPastedText,
} from "./pairing.ts";
import {
  FAMILY_STORAGE_KEY,
  addMember,
  createFamily,
  familyView,
  parseFamily,
  removeMember,
  serializeFamily,
} from "./storage.ts";
import { FAILED_MESSAGE, VERIFIED_MESSAGE, codeCheckResult } from "./verify.ts";

const SECRET = toBase64Url(new Uint8Array(32).map((_, i) => i + 1));
const T0 = 1_765_000_000_000; // fixed time for repeatable tests

// --- secret ---

test("secret is 32 random bytes, base64url", () => {
  const a = generateSecret();
  const b = generateSecret();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
  assert.equal(fromBase64Url(a)?.length, SECRET_BYTES);
  assert.ok(isValidSecret(a));
});

test("invalid secrets are rejected", () => {
  for (const s of [undefined, 42, "", "abc", "!!!!", toBase64Url(new Uint8Array(16)), SECRET + "A"]) {
    assert.equal(isValidSecret(s), false, String(s));
  }
});

test("Math.random is never used in the family code", () => {
  for (const f of ["code.ts", "pairing.ts", "storage.ts", "verify.ts"]) {
    const src = readFileSync(new URL(`./${f}`, import.meta.url), "utf8");
    assert.ok(!src.includes("Math.random"), f);
  }
});

// --- code generation ---

test("RFC 4226 dynamic truncation vector", () => {
  const hex = "1f8698690e02ca16618550ef7f19da8e945b555a";
  const bytes = Uint8Array.from(hex.match(/../g)!.map((h) => parseInt(h, 16)));
  assert.equal(truncate(bytes), "872921");
});

test("code matches an independent HMAC-SHA256 computation", async () => {
  const window = windowFor(T0);
  const hmac = createHmac("sha256", Buffer.from(fromBase64Url(SECRET)!))
    .update(`rohan:${window}`)
    .digest();
  assert.equal(await codeForWindow(SECRET, "rohan", window), truncate(new Uint8Array(hmac)));
});

test("codes are always six digits, zero-padded", async () => {
  for (let i = 0; i < 300; i++) {
    const code = await codeForWindow(SECRET, "rohan", i);
    assert.match(code, /^\d{6}$/);
  }
  // Leading zeros are kept.
  assert.equal(truncate(new Uint8Array(20)), "000000");
});

test("same secret, member and window give the same code", async () => {
  assert.equal(await generateCode(SECRET, "rohan", T0), await generateCode(SECRET, "rohan", T0 + 1));
});

test("each member has a different code", async () => {
  assert.notEqual(await generateCode(SECRET, "rohan", T0), await generateCode(SECRET, "ananya", T0));
});

test("member id is stable across case and spacing", () => {
  assert.equal(memberIdFor("  Rohan   Kumar "), "rohan kumar");
  assert.equal(memberIdFor("ROHAN KUMAR"), memberIdFor("rohan kumar"));
});

// --- time windows ---

test("code rotates every 30 seconds", async () => {
  const start = windowFor(T0) * WINDOW_MS;
  const a = await generateCode(SECRET, "rohan", start);
  assert.equal(await generateCode(SECRET, "rohan", start + WINDOW_MS - 1), a);
  assert.notEqual(await generateCode(SECRET, "rohan", start + WINDOW_MS), a);
});

test("countdown shows seconds until the code changes", () => {
  const start = windowFor(T0) * WINDOW_MS;
  assert.equal(secondsRemaining(start), 30);
  assert.equal(secondsRemaining(start + 1), 30);
  assert.equal(secondsRemaining(start + 29_001), 1);
  assert.equal(secondsRemaining(start + 15_000), 15);
});

// --- verification ---

test("current code verifies", async () => {
  const code = await generateCode(SECRET, "rohan", T0);
  assert.deepEqual(await verifyCode(SECRET, "rohan", code, T0), { ok: true, drift: 0 });
});

test("previous and next windows are accepted (clock drift)", async () => {
  const prev = await generateCode(SECRET, "rohan", T0 - WINDOW_MS);
  const next = await generateCode(SECRET, "rohan", T0 + WINDOW_MS);
  assert.deepEqual(await verifyCode(SECRET, "rohan", prev, T0), { ok: true, drift: -1 });
  assert.deepEqual(await verifyCode(SECRET, "rohan", next, T0), { ok: true, drift: 1 });
});

test("codes two windows away are rejected", async () => {
  const old = await generateCode(SECRET, "rohan", T0 - 2 * WINDOW_MS);
  const future = await generateCode(SECRET, "rohan", T0 + 2 * WINDOW_MS);
  const cur = await generateCode(SECRET, "rohan", T0);
  if (old !== cur) assert.equal((await verifyCode(SECRET, "rohan", old, T0)).ok, false);
  if (future !== cur) assert.equal((await verifyCode(SECRET, "rohan", future, T0)).ok, false);
});

test("wrong secret is rejected", async () => {
  const code = await generateCode(generateSecret(), "rohan", T0);
  assert.equal((await verifyCode(SECRET, "rohan", code, T0)).ok, false);
});

test("another member's code is rejected", async () => {
  const code = await generateCode(SECRET, "ananya", T0);
  assert.equal((await verifyCode(SECRET, "rohan", code, T0)).ok, false);
});

test("spaces and dashes in a typed code are ignored; bad input fails safely", async () => {
  const code = await generateCode(SECRET, "rohan", T0);
  assert.ok((await verifyCode(SECRET, "rohan", `${code.slice(0, 3)} ${code.slice(3)}`, T0)).ok);
  assert.ok((await verifyCode(SECRET, "rohan", `${code.slice(0, 3)}-${code.slice(3)}`, T0)).ok);
  for (const bad of ["", "12345", "1234567", "abcdef"]) {
    assert.equal((await verifyCode(SECRET, "rohan", bad, T0)).ok, false, bad);
  }
  assert.equal((await verifyCode("broken", "rohan", code, T0)).ok, false);
  assert.equal(cleanCodeInput(" 12-34 56 "), "123456");
});

// --- pairing ---

test("pairing payload round-trips and has the agreed shape", () => {
  const payload = encodePairing({ familyName: "The Sharmas", secret: SECRET });
  assert.match(payload, /^[A-Za-z0-9_-]+$/, "URL-safe");
  const json = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)!));
  assert.deepEqual(Object.keys(json).sort(), ["familyName", "secret", "v"]);
  assert.equal(json.v, 1);
  assert.deepEqual(parsePairing(payload), { ok: true, data: { familyName: "The Sharmas", secret: SECRET } });
});

test("malformed pairing payloads are rejected with a plain message", () => {
  const enc = (o: unknown) => toBase64Url(new TextEncoder().encode(JSON.stringify(o)));
  const bad = [
    "",
    "not base64!",
    "a",
    toBase64Url(new TextEncoder().encode("not json")),
    enc(null),
    enc([1, 2]),
    enc({ v: 1, familyName: "", secret: SECRET }),
    enc({ v: 1, familyName: "x".repeat(41), secret: SECRET }),
    enc({ v: 1, familyName: "Fam", secret: "short" }),
    enc({ v: 1, familyName: "Fam" }),
    enc({ v: 1, familyName: 7, secret: SECRET }),
    "A".repeat(1000),
  ];
  for (const p of bad) {
    const r = parsePairing(p);
    assert.equal(r.ok, false, p.slice(0, 30));
    if (!r.ok) assert.ok(r.error.length > 0 && !r.error.includes(SECRET));
  }
  const v2 = parsePairing(enc({ v: 2, familyName: "Fam", secret: SECRET }));
  assert.ok(!v2.ok && v2.error.includes("different version"));
});

test("join link uses the # part, so the secret is not sent to the server", () => {
  const link = pairingLink("https://example.app", { familyName: "Fam", secret: SECRET });
  assert.ok(link.startsWith("https://example.app/family#join="));
  assert.ok(!link.split("#")[0].includes("join"));
  const payload = joinPayloadFromHash(new URL(link).hash);
  assert.ok(payload && parsePairing(payload).ok);
});

test("pasted link, fragment or bare payload are all accepted", () => {
  const payload = encodePairing({ familyName: "Fam", secret: SECRET });
  for (const text of [`https://x.app/family#join=${payload}`, `#join=${payload}`, payload, `  ${payload}\n`]) {
    assert.equal(payloadFromPastedText(text), payload, text);
  }
  assert.equal(joinPayloadFromHash("#other=1"), null);
  assert.equal(joinPayloadFromHash("#join=%E0%A4%A"), "");
});

// --- local storage ---

test("family round-trips through storage", () => {
  const fam = createFamily("The Sharmas", "Papa", SECRET)!;
  const added = addMember(fam, "Rohan");
  assert.ok(added.ok);
  const loaded = parseFamily(serializeFamily(added.data));
  assert.deepEqual(loaded, { status: "ok", data: added.data });
  assert.equal(FAMILY_STORAGE_KEY, "pehchaan.family.v1");
});

test("missing storage is 'none'; damaged storage is 'damaged'", () => {
  assert.deepEqual(parseFamily(null), { status: "none" });
  assert.deepEqual(parseFamily(""), { status: "none" });
  const good = JSON.parse(serializeFamily(createFamily("Fam", "Papa", SECRET)!));
  const damaged = [
    "{not json",
    "null",
    "[]",
    "42",
    JSON.stringify({ ...good, v: 2 }),
    JSON.stringify({ ...good, secret: "short" }),
    JSON.stringify({ ...good, secret: undefined }),
    JSON.stringify({ ...good, familyName: "" }),
    JSON.stringify({ ...good, me: null }),
    JSON.stringify({ ...good, me: { name: "" } }),
  ];
  for (const raw of damaged) assert.deepEqual(parseFamily(raw), { status: "damaged" }, raw);
});

test("bad member entries are dropped, not fatal", () => {
  const good = JSON.parse(serializeFamily(createFamily("Fam", "Papa", SECRET)!));
  const raw = JSON.stringify({
    ...good,
    members: [{ name: "Rohan" }, null, 5, { name: "" }, { name: "rohan" }, { name: "papa" }, { name: "Ananya" }],
  });
  const r = parseFamily(raw);
  assert.equal(r.status, "ok");
  if (r.status === "ok") assert.deepEqual(r.data.members.map((m) => m.name), ["Rohan", "Ananya"]);
});

test("member list rules", () => {
  let fam = createFamily("Fam", "Papa", SECRET)!;
  assert.equal(createFamily("", "Papa", SECRET), null);
  assert.equal(createFamily("Fam", "Papa", "bad"), null);
  assert.equal(addMember(fam, "papa").ok, false, "own name");
  fam = (addMember(fam, "Rohan") as { ok: true; data: typeof fam }).data;
  assert.equal(addMember(fam, " ROHAN ").ok, false, "duplicate");
  assert.equal(addMember(fam, "").ok, false, "empty");
  assert.deepEqual(removeMember(fam, "rohan").members, []);
});

// --- risk integration ---

test("failed code is always CRITICAL", () => {
  for (const text of ["", "Hi Papa, all fine?", "Send money now, don't tell Mummy"]) {
    const r = codeCheckResult(false, text);
    assert.equal(r.matched, false);
    assert.equal(r.message, FAILED_MESSAGE);
    assert.equal(r.risk.riskLevel, "CRITICAL", text);
    assert.equal(r.risk.verification, "FAILED");
  }
});

test("matching code does not make a payment or secrecy request LOW", () => {
  const r = codeCheckResult(true, "Papa send money on UPI right now, don't tell anyone");
  assert.equal(r.message, VERIFIED_MESSAGE);
  assert.ok(["HIGH", "CRITICAL"].includes(r.risk.riskLevel), r.risk.riskLevel);
  assert.ok(r.risk.stages.includes("PAYMENT"));
});

test("matching code with no request is still at least MEDIUM", () => {
  assert.equal(codeCheckResult(true).risk.riskLevel, "MEDIUM");
  assert.equal(codeCheckResult(true, "Send money").risk.riskLevel, "MEDIUM");
});

test("success copy never calls a request safe", () => {
  const all = [VERIFIED_MESSAGE, ...codeCheckResult(true).risk.limitations].join(" ").toLowerCase();
  assert.ok(!/\bsafe\b/.test(all));
  assert.ok(VERIFIED_MESSAGE.includes("double-check"));
});

// --- no secret leakage ---

test("the screen view of a family has no secret", () => {
  const fam = createFamily("Fam", "Papa", SECRET)!;
  const view = familyView(fam);
  assert.ok(!("secret" in view));
  assert.ok(!JSON.stringify(view).includes(SECRET));
});

test("no console logging in family code or components", () => {
  const files = [
    ...readdirSync(new URL(".", import.meta.url)).map((f) => join(new URL(".", import.meta.url).pathname, f)),
  ];
  const compDir = new URL("../../components/family/", import.meta.url).pathname;
  try {
    for (const f of readdirSync(compDir)) files.push(join(compDir, f));
  } catch {
    // Components folder may not exist in isolated runs.
  }
  for (const f of files) {
    if (!statSync(f).isFile() || f.endsWith(".test.ts")) continue;
    assert.ok(!/console\.(log|info|debug|warn|error)/.test(readFileSync(f, "utf8")), f);
  }
});
