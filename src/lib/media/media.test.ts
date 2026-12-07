// Media check: file validation by signature, frame sampling and de-duplication, camera lifecycle, OCR text.
// Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { MEDIA_MAX_BYTES, sniffMediaFormat, validateMediaBytes, validateMediaFile } from "./validate.ts";
import { CAMERA_MAX_AUTO_FRAMES, CAMERA_MIN_INTERVAL_MS, averageHash, createFrameDeduper, fitWithin, greyscaleGrid, hammingDistance, planFrameTimes } from "./frames.ts";
import { createCamera, describeCameraFailure, browserCameraEnv } from "./camera.ts";
import { cleanOcrText, isPoorOcr } from "../ocr/text.ts";

const bytes = (...parts: (string | number[])[]) => {
  const out: number[] = [];
  for (const p of parts) {
    if (typeof p === "string") out.push(...[...p].map((c) => c.charCodeAt(0)));
    else out.push(...p);
  }
  while (out.length < 16) out.push(0);
  return Uint8Array.from(out);
};
const WAV = bytes("RIFF", [0, 0, 0, 0], "WAVE");
const MP3_ID3 = bytes("ID3", [4, 0, 0]);
const MP3_FRAME = bytes([0xff, 0xfb, 0x90, 0x00]);
const MP4 = bytes([0, 0, 0, 0x20], "ftypisom");
const M4A = bytes([0, 0, 0, 0x20], "ftypM4A ");
const MOV = bytes([0, 0, 0, 0x14], "ftypqt  ");
const WEBM = bytes([0x1a, 0x45, 0xdf, 0xa3]);
const OGG = bytes("OggS");
const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const file = (name: string, type = "", size = 1000) => ({ name, type, size });

// --- validation ---

test("supported formats are recognised from their signature bytes", () => {
  assert.equal(sniffMediaFormat(WAV)?.format, "WAV");
  assert.equal(sniffMediaFormat(MP3_ID3)?.format, "MP3");
  assert.equal(sniffMediaFormat(MP3_FRAME)?.format, "MP3");
  assert.equal(sniffMediaFormat(MP4)?.format, "MP4");
  assert.equal(sniffMediaFormat(M4A)?.kind, "audio");
  assert.equal(sniffMediaFormat(MOV)?.format, "MOV");
  assert.equal(sniffMediaFormat(WEBM)?.format, "WEBM");
  assert.equal(sniffMediaFormat(OGG)?.format, "OGG");
  assert.equal(sniffMediaFormat(PNG), null);
  assert.equal(sniffMediaFormat(new Uint8Array(4)), null);
});

test("size limit, empty files and unknown extensions are rejected with plain messages", () => {
  assert.match((validateMediaFile(file("a.mp4", "video/mp4", MEDIA_MAX_BYTES + 1)) as { error: string }).error, /100 MB/);
  assert.equal(validateMediaFile(file("a.mp4", "video/mp4", 0)).ok, false);
  assert.equal(validateMediaFile(file("a.exe", "application/x-msdownload")).ok, false);
  assert.equal(validateMediaFile(file("a.mp4", "text/html")).ok, false);
  assert.equal(validateMediaFile(file("a.mp4", "video/mp4", MEDIA_MAX_BYTES)).ok, true);
});

test("a renamed file is caught: the extension alone is never trusted", () => {
  const r = validateMediaBytes(file("voice.mp3", "audio/mpeg"), PNG);
  assert.equal(r.ok, false);
  const mismatch = validateMediaBytes(file("voice.mp3", "audio/mpeg"), WAV);
  assert.equal(mismatch.ok, false);
  assert.match((mismatch as { error: string }).error, /renamed/);
});

test("valid audio and video files pass with the right kind", () => {
  assert.deepEqual(validateMediaBytes(file("call.wav", "audio/wav"), WAV), { ok: true, kind: "audio", format: "WAV" });
  assert.deepEqual(validateMediaBytes(file("clip.mp4", "video/mp4"), MP4), { ok: true, kind: "video", format: "MP4" });
  assert.deepEqual(validateMediaBytes(file("note.m4a", "audio/mp4"), M4A), { ok: true, kind: "audio", format: "M4A" });
  assert.deepEqual(validateMediaBytes(file("voice.webm", "audio/webm"), WEBM), { ok: true, kind: "audio", format: "WEBM" });
  assert.deepEqual(validateMediaBytes(file("clip.webm", "video/webm"), WEBM), { ok: true, kind: "video", format: "WEBM" });
  assert.equal(validateMediaBytes(file("voice.ogg", ""), OGG).ok, true);
});

// --- frames ---

test("video frame sampling is spaced out and capped", () => {
  assert.deepEqual(planFrameTimes(0), []);
  assert.deepEqual(planFrameTimes(Number.NaN), []);
  assert.deepEqual(planFrameTimes(12, 5), [0.5, 5.5, 10.5]);
  const long = planFrameTimes(3600, 5, 24);
  assert.equal(long.length, 24, "never more than the cap");
  assert.ok(long[1] - long[0] >= 150, "spread across the whole video");
  assert.ok(long.every((t) => t < 3600));
});

test("camera sampling limits are conservative", () => {
  assert.ok(CAMERA_MIN_INTERVAL_MS >= 2000);
  assert.ok(CAMERA_MAX_AUTO_FRAMES > 0 && CAMERA_MAX_AUTO_FRAMES <= 200);
});

test("identical or near-identical frames are not read twice", () => {
  const pattern = Array.from({ length: 256 }, (_, i) => (i % 2 ? 200 : 20));
  const h1 = averageHash(pattern);
  const h2 = averageHash(pattern.map((v, i) => (i === 0 ? v + 1 : v)));
  const h3 = averageHash(Array.from({ length: 256 }, (_, i) => (i < 128 ? 220 : 10)));
  assert.equal(h1.length, 256);
  assert.equal(hammingDistance(h1, h2), 0);
  const d = createFrameDeduper();
  assert.equal(d.isNew(h1), true);
  assert.equal(d.isNew(h2), false);
  assert.equal(d.isNew(h3), true);
  assert.equal(averageHash(new Array(256).fill(100)), "0".repeat(256));
  d.reset();
  assert.equal(d.isNew(h1), true);
});

/** A white screen with dark "text bars": rows of the given lengths (in cells of a 64x64 image). */
function textScreen(lineLengths: number[]): Uint8ClampedArray {
  const w = 64, h = 64;
  const px = new Uint8ClampedArray(w * h * 4).fill(255);
  lineLengths.forEach((len, row) => {
    for (let y = 20 + row * 12; y < 26 + row * 12; y++)
      for (let x = 6; x < 6 + len; x++) {
        const i = (y * w + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = 20;
      }
  });
  return px;
}

test("two different text screens with a similar layout are both read (regression)", () => {
  const a = averageHash(greyscaleGrid(textScreen([40, 50]), 64, 64));
  const b = averageHash(greyscaleGrid(textScreen([36, 30]), 64, 64));
  const d = createFrameDeduper();
  assert.equal(d.isNew(a), true);
  assert.equal(d.isNew(b), true, "a different screen of text is not mistaken for a repeat");
  assert.equal(d.isNew(averageHash(greyscaleGrid(textScreen([40, 50]), 64, 64))), false);
});

test("greyscale downsampling and resizing before OCR", () => {
  const rgba = new Uint8ClampedArray(32 * 32 * 4).fill(255);
  const g = greyscaleGrid(rgba, 32, 32);
  assert.equal(g.length, 256);
  assert.ok(Math.abs(g[0] - 255) < 0.01);
  assert.deepEqual(fitWithin(4000, 3000), { width: 1280, height: 960 });
  assert.deepEqual(fitWithin(640, 480), { width: 640, height: 480 }, "never upscaled");
});

// --- camera lifecycle ---

function fakeCameraEnv(opts: { deny?: string } = {}) {
  const tracks: { stopped: boolean; stop(): void }[] = [];
  const constraints: unknown[] = [];
  let hold: ((s: { getTracks(): typeof tracks }) => void) | null = null;
  let manual = false;
  const make = () => {
    const t = { stopped: false, stop() { this.stopped = true; } };
    tracks.push(t);
    return { getTracks: () => [t] };
  };
  return {
    tracks,
    constraints,
    env: {
      getUserMedia: (c: unknown) => {
        constraints.push(c);
        if (opts.deny) return Promise.reject(Object.assign(new Error("x"), { name: opts.deny }));
        if (manual) return new Promise<ReturnType<typeof make>>((r) => (hold = r));
        return Promise.resolve(make());
      },
    },
    holdPermission() {
      manual = true;
    },
    grant() {
      hold?.(make());
    },
  };
}

test("camera asks for video only, and stop ends every track", async () => {
  const f = fakeCameraEnv();
  const cam = createCamera(f.env);
  const r = await cam.start("environment");
  assert.equal(r.ok, true);
  assert.equal(cam.active, true);
  assert.deepEqual((f.constraints[0] as { audio: boolean }).audio, false, "never the microphone");
  cam.stop();
  assert.equal(cam.active, false);
  assert.ok(f.tracks.every((t) => t.stopped));
});

test("switching cameras releases the previous stream", async () => {
  const f = fakeCameraEnv();
  const cam = createCamera(f.env);
  await cam.start("environment");
  await cam.start("user");
  assert.equal(f.tracks[0].stopped, true);
  assert.equal(f.tracks[1].stopped, false);
  cam.stop();
});

test("camera permission denied and missing camera give plain messages", async () => {
  const denied = await createCamera(fakeCameraEnv({ deny: "NotAllowedError" }).env).start("user");
  assert.deepEqual(denied, { ok: false, reason: "denied" });
  assert.match(describeCameraFailure("denied"), /blocked/);
  const none = await createCamera(fakeCameraEnv({ deny: "NotFoundError" }).env).start("user");
  assert.deepEqual(none, { ok: false, reason: "no-device" });
  assert.deepEqual(await createCamera({}).start("user"), { ok: false, reason: "unsupported" });
  assert.deepEqual(browserCameraEnv(undefined), {});
});

test("stopping while the camera permission prompt is open stops the late stream", async () => {
  const f = fakeCameraEnv();
  f.holdPermission();
  const cam = createCamera(f.env);
  const pending = cam.start("environment");
  cam.stop();
  f.grant();
  assert.equal((await pending).ok, false);
  assert.equal(f.tracks[0].stopped, true);
  assert.equal(cam.active, false);
});

// --- OCR text ---

test("OCR text is tidied and poor results ask the person to type instead", () => {
  assert.equal(cleanOcrText("  Your   account \n ~~ \n\n will be blocked  "), "Your account\nwill be blocked");
  assert.equal(isPoorOcr("ab"), true);
  assert.equal(isPoorOcr("Your account will be blocked today, update KYC now", 30), true, "low engine confidence");
  assert.equal(isPoorOcr("Your account will be blocked today, update KYC now", 88), false);
  assert.equal(isPoorOcr("|| ~~ :: ;; .. -- __ == ++ ** Your"), true);
  assert.equal(isPoorOcr("आपका खाता आज बंद हो जाएगा, अभी केवाईसी अपडेट करें", 80), false);
});
