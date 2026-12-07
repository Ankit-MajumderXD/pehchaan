// Image Trust Check: upload validation, metadata reading and outcome classification.
// Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_IMAGE_BYTES, formatBytes, sniffImageFormat, validateImageFile } from "./validate.ts";
import { editingSoftware, formatExifDate, readImageMetadata } from "./metadata.ts";
import { IMAGE_LIMITATIONS, SAMPLE_PICTURE_TEXT, assessImage, findPictureTerms } from "./assess.ts";

// ---------------------------------------------------------------- fixtures --

/** Little-endian TIFF block with ASCII tags in IFD0 and an optional GPS pointer. */
function tiff(tags: Record<number, string>, gps = false): Uint8Array {
  const entries = Object.entries(tags).map(([t, v]) => [Number(t), v + "\0"] as const);
  const count = entries.length + (gps ? 1 : 0);
  const ifdSize = 2 + count * 12 + 4;
  let dataOffset = 8 + ifdSize;
  const head: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0];
  const ifd: number[] = [count & 0xff, count >> 8];
  const data: number[] = [];
  const u16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];
  const u32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff];
  for (const [tag, value] of entries) {
    const bytes = [...value].map((c) => c.charCodeAt(0));
    ifd.push(...u16(tag), ...u16(2), ...u32(bytes.length));
    if (bytes.length <= 4) ifd.push(...bytes, ...Array(4 - bytes.length).fill(0));
    else {
      ifd.push(...u32(dataOffset));
      data.push(...bytes);
      dataOffset += bytes.length;
    }
  }
  if (gps) ifd.push(...u16(0x8825), ...u16(4), ...u32(1), ...u32(dataOffset));
  ifd.push(0, 0, 0, 0);
  // A GPS IFD with one latitude entry; its value must never surface.
  const gpsIfd = gps ? [1, 0, ...u16(2), ...u16(5), ...u32(3), ...u32(0), 0, 0, 0, 0] : [];
  return Uint8Array.from([...head, ...ifd, ...data, ...gpsIfd]);
}

function jpegWithExif(t: Uint8Array): Uint8Array {
  const payload = [..."Exif\0\0"].map((c) => c.charCodeAt(0)).concat([...t]);
  const len = payload.length + 2;
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 0xff, ...payload, 0xff, 0xda, 0, 2, 0xff, 0xd9]);
}

function pngWithExif(t: Uint8Array): Uint8Array {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const n = t.length;
  const chunk = [n >>> 24, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff, ...[..."eXIf"].map((c) => c.charCodeAt(0)), ...t, 0, 0, 0, 0];
  const iend = [0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0, 0, 0, 0];
  return Uint8Array.from([...sig, ...chunk, ...iend]);
}

function webpWithExif(t: Uint8Array): Uint8Array {
  const n = t.length;
  const chunk = [...[..."EXIF"].map((c) => c.charCodeAt(0)), n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, n >>> 24, ...t, ...(n % 2 ? [0] : [])];
  const body = [...[..."WEBP"].map((c) => c.charCodeAt(0)), ...chunk];
  const s = body.length;
  return Uint8Array.from([...[..."RIFF"].map((c) => c.charCodeAt(0)), s & 0xff, (s >> 8) & 0xff, (s >> 16) & 0xff, s >>> 24, ...body]);
}

// -------------------------------------------------------------- validation --

test("accepts JPG, JPEG, PNG and WebP", () => {
  for (const [name, type, format] of [
    ["a.jpg", "image/jpeg", "JPEG"],
    ["a.JPEG", "image/jpeg", "JPEG"],
    ["a.png", "image/png", "PNG"],
    ["a.webp", "image/webp", "WEBP"],
  ] as const) {
    const r = validateImageFile({ name, type, size: 1000 });
    assert.deepEqual(r, { ok: true, format });
  }
});

test("rejects other file types, including disguised ones", () => {
  for (const f of [
    { name: "a.gif", type: "image/gif" },
    { name: "a.svg", type: "image/svg+xml" },
    { name: "a.pdf", type: "application/pdf" },
    { name: "a.heic", type: "image/heic" },
    { name: "a.png", type: "text/html" },
    { name: "a.jpg", type: "image/png" },
    { name: "noextension", type: "" },
  ]) {
    const r = validateImageFile({ ...f, size: 1000 });
    assert.equal(r.ok, false, f.name + " " + f.type);
  }
});

test("rejects empty and oversized files", () => {
  assert.equal(validateImageFile({ name: "a.png", type: "image/png", size: 0 }).ok, false);
  assert.equal(validateImageFile({ name: "a.png", type: "image/png", size: MAX_IMAGE_BYTES }).ok, true);
  const big = validateImageFile({ name: "a.png", type: "image/png", size: MAX_IMAGE_BYTES + 1 });
  assert.equal(big.ok, false);
  if (!big.ok) assert.match(big.error, /10 MB/);
});

test("accepts a known extension when the browser gives no type", () => {
  assert.deepEqual(validateImageFile({ name: "photo.webp", type: "", size: 10 }), { ok: true, format: "WEBP" });
});

test("sniffs the real format from the first bytes", () => {
  assert.equal(sniffImageFormat(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), "JPEG");
  assert.equal(sniffImageFormat(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "PNG");
  assert.equal(sniffImageFormat(webpWithExif(new Uint8Array(0))), "WEBP");
  assert.equal(sniffImageFormat(new TextEncoder().encode("<svg onload=alert(1)>")), null);
  assert.equal(sniffImageFormat(new Uint8Array(0)), null);
});

test("formats sizes in plain units", () => {
  assert.equal(formatBytes(500), "500 bytes");
  assert.equal(formatBytes(2048), "2 KB");
  assert.equal(formatBytes(3.5 * 1024 * 1024), "3.5 MB");
});

// ---------------------------------------------------------------- metadata --

const CAMERA = { 0x010f: "Synthetic", 0x0110: "TestCam 1", 0x0132: "2024:03:05 14:22:10" };

test("reads camera details from JPEG EXIF", () => {
  const m = readImageMetadata(jpegWithExif(tiff(CAMERA)), "JPEG");
  assert.equal(m.hasExif, true);
  assert.equal(m.make, "Synthetic");
  assert.equal(m.model, "TestCam 1");
  assert.equal(m.dateTaken, "2024:03:05 14:22:10");
  assert.equal(m.hasLocation, false);
});

test("reads EXIF from PNG and WebP too", () => {
  assert.equal(readImageMetadata(pngWithExif(tiff(CAMERA)), "PNG").make, "Synthetic");
  assert.equal(readImageMetadata(webpWithExif(tiff(CAMERA)), "WEBP").model, "TestCam 1");
});

test("notes location data exists but never exposes it", () => {
  const m = readImageMetadata(jpegWithExif(tiff(CAMERA, true)), "JPEG");
  assert.equal(m.hasLocation, true);
  assert.deepEqual(Object.keys(m).sort(), ["dateTaken", "hasExif", "hasLocation", "make", "model"]);
  assert.ok(!JSON.stringify(m).match(/lat|lon|gps/i));
});

test("files without EXIF, and broken files, return empty details without throwing", () => {
  assert.deepEqual(readImageMetadata(Uint8Array.from([0xff, 0xd8, 0xff, 0xda, 0, 2]), "JPEG"), { hasExif: false, hasLocation: false });
  assert.deepEqual(readImageMetadata(Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, 40, 69, 120]), "JPEG").hasExif, false);
  const corrupt = jpegWithExif(Uint8Array.from([0x49, 0x49, 42, 0, 0xff, 0xff, 0xff, 0x7f]));
  assert.equal(readImageMetadata(corrupt, "JPEG").make, undefined);
});

test("spots editing apps and formats dates", () => {
  const m = readImageMetadata(jpegWithExif(tiff({ 0x0131: "Adobe Photoshop 25.0" })), "JPEG");
  assert.equal(editingSoftware(m), "Adobe Photoshop 25.0");
  assert.equal(editingSoftware({ hasExif: true, hasLocation: false, software: "Android 14" }), undefined);
  assert.equal(formatExifDate("2024:03:05 14:22:10"), "5 Mar 2024, 14:22");
  assert.equal(formatExifDate("unknown"), "unknown");
});

// ---------------------------------------------------------- classification --

const plain = { hasExif: true, hasLocation: false, make: "Synthetic" };

test("harmless words give no strong warning signs, never 'genuine'", () => {
  const a = assessImage({ text: "Happy birthday! See you at dinner on Sunday.", textSource: "typed", metadata: plain });
  assert.equal(a.outcome, "NO_STRONG_SIGNS");
  assert.equal(a.reasons.filter((r) => r.kind !== "file").length, 0);
  assert.ok(a.limitations.includes(IMAGE_LIMITATIONS.noForensics));
});

test("fake KYC / bank screenshot is high concern, with reasons and quotes", () => {
  const a = assessImage({ text: SAMPLE_PICTURE_TEXT, textSource: "typed", metadata: null });
  assert.equal(a.outcome, "HIGH_CONCERN");
  assert.ok(a.reasons.length >= 3);
  assert.ok(a.reasons.every((r) => r.title && r.detail));
  assert.ok(a.reasons.some((r) => r.id === "link"));
  assert.ok(a.reasons.filter((r) => r.kind === "words").every((r) => r.quotes.length > 0));
});

test("OTP and UPI payment requests are high concern", () => {
  assert.equal(assessImage({ text: "Share the OTP you received to complete verification", textSource: "typed", metadata: null }).outcome, "HIGH_CONCERN");
  assert.equal(assessImage({ text: "Send money on UPI right now, urgent", textSource: "typed", metadata: null }).outcome, "HIGH_CONCERN");
});

test("QR-to-receive-money is always high concern", () => {
  const a = assessImage({ text: "Scan this QR code to receive your refund", textSource: "typed", metadata: null });
  assert.equal(a.outcome, "HIGH_CONCERN");
  assert.ok(a.reasons.some((r) => r.id === "qr-receive" && r.tone === "red"));
});

test("Hindi and Hinglish screenshot text is checked", () => {
  assert.equal(assessImage({ text: "ओटीपी बताइए वरना खाता बंद हो जाएगा", textSource: "typed", metadata: null }).outcome, "HIGH_CONCERN");
  assert.equal(assessImage({ text: "beta jaldi paise bhejo, kisi ko mat batana", textSource: "typed", metadata: null }).outcome, "HIGH_CONCERN");
  assert.ok(findPictureTerms("आपने जीत लिया इनाम, फीस जमा करें").some((r) => r.id === "prize"));
  assert.ok(findPictureTerms("aaj raat bijli kat jayegi").some((r) => r.id === "disconnect"));
});

test("a payment ask alone needs verification; with pressure it is high concern", () => {
  assert.equal(assessImage({ text: "Pay using UPI to this ID", textSource: "typed", metadata: null }).outcome, "NEEDS_VERIFICATION");
  assert.equal(assessImage({ text: "Pay using UPI to this ID immediately", textSource: "typed", metadata: null }).outcome, "HIGH_CONCERN");
});

test("prize plus a release fee is high concern; prize alone needs verification", () => {
  assert.equal(assessImage({ text: "Congratulations, you won a lucky draw prize", textSource: "typed", metadata: null }).outcome, "NEEDS_VERIFICATION");
  assert.equal(assessImage({ text: "You won the lottery. Pay the processing fee to claim it", textSource: "typed", metadata: null }).outcome, "HIGH_CONCERN");
});

test("metadata alone can ask for verification but never gives high concern", () => {
  const edited = { hasExif: true, hasLocation: true, software: "Canva" };
  const a = assessImage({ text: "", textSource: "none", metadata: edited });
  assert.equal(a.outcome, "NEEDS_VERIFICATION");
  assert.ok(a.reasons.some((r) => r.id === "edited"));
  assert.ok(a.reasons.some((r) => r.id === "location"));
  assert.ok(a.limitations.includes(IMAGE_LIMITATIONS.noText));
  const stripped = assessImage({ text: "", textSource: "none", metadata: { hasExif: false, hasLocation: false } });
  assert.equal(stripped.outcome, "NO_STRONG_SIGNS");
  assert.equal(stripped.reasons.find((r) => r.id === "no-exif")?.tone, "neutral");
});

test("states honestly when text was not read automatically", () => {
  assert.ok(assessImage({ text: "hello", textSource: "typed", metadata: null }).limitations.includes(IMAGE_LIMITATIONS.noOcr));
  assert.ok(assessImage({ text: "hello", textSource: "browser", metadata: null }).limitations.includes(IMAGE_LIMITATIONS.browserOcr));
});

test("guidance never asks for OTP, PIN or passwords and points to 1930", () => {
  const a = assessImage({ text: "", textSource: "none", metadata: null });
  assert.ok(a.guidance.some((g) => g.includes("1930")));
  assert.ok(a.guidance.every((g) => !/enter your (otp|pin|password)/i.test(g)));
});
