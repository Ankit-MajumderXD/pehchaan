// Privacy guards over the source code: no logging of content, no hidden uploads, no media in storage,
// no unsafe HTML, and every media/stream resource has a cleanup path. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(process.cwd(), "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) ? [p] : [];
  });
}
const all = files(SRC).map((p) => ({ path: relative(SRC, p), code: readFileSync(p, "utf8") }));

test("no console logging anywhere in the app (transcripts, messages and media are never logged)", () => {
  const offenders = all.filter((f) => /\bconsole\.(log|info|debug|warn|error|trace)\s*\(/.test(f.code)).map((f) => f.path);
  assert.deepEqual(offenders, []);
});

test("network calls exist only for user-started model downloads, never for user content", () => {
  // No direct requests anywhere in the app.
  const direct = all.filter((f) => /\bfetch\s*\(|XMLHttpRequest|sendBeacon|new WebSocket|EventSource\(/.test(f.code)).map((f) => f.path);
  assert.deepEqual(direct, []);
  // The global fetch is referenced in one place: handed to the Whisper model downloader (modelCache.ts),
  // which requests only a model URL from WHISPER_MODELS, after the person taps the download button.
  const refs = all.filter((f) => /\bfetch\b/.test(f.code.replace(/fetchImpl|FetchLike/g, ""))).map((f) => f.path);
  assert.deepEqual(refs, ["components/media/UploadMedia.tsx"]);
});

test("media, transcripts and messages are never written to storage", () => {
  const writers = all.filter((f) => /localStorage\.setItem|sessionStorage\.setItem|indexedDB\.open/.test(f.code)).map((f) => f.path);
  // Only the trusted contact and family records are stored (CLAUDE.md).
  for (const p of writers) assert.ok(/simple\/useTrustedContact|family\//.test(p), `unexpected storage write in ${p}`);
});

test("user and OCR text is never rendered as HTML", () => {
  const unsafe = all.filter((f) => /dangerouslySetInnerHTML|\.innerHTML\s*=|insertAdjacentHTML|document\.write/.test(f.code)).map((f) => f.path);
  assert.deepEqual(unsafe, []);
});

test("suspicious links are never opened automatically", () => {
  const openers = all.filter((f) => /window\.open\(|location\.(?:href|assign|replace)\s*[=(]/.test(f.code)).map((f) => f.path);
  assert.deepEqual(openers, []);
});

test("camera asks for video only; microphone only where listening is the feature", () => {
  const camera = all.find((f) => f.path === "lib/media/camera.ts")!.code;
  assert.match(camera, /audio: false/);
  const gum = all.filter((f) => /getUserMedia/.test(f.code)).map((f) => f.path).sort();
  assert.deepEqual(gum, ["lib/audio/micMeter.ts", "lib/media/camera.ts"]);
});

test("every object URL that is created is also revoked", () => {
  for (const f of all.filter((x) => /URL\.createObjectURL/.test(x.code))) {
    assert.match(f.code, /URL\.revokeObjectURL/, `${f.path} creates object URLs without revoking them`);
  }
});

test("streams, workers and models have cleanup paths", () => {
  const code = (p: string) => all.find((f) => f.path === p)!.code;
  assert.match(code("lib/audio/micMeter.ts"), /t\.stop\(\)/);
  assert.match(code("lib/audio/micMeter.ts"), /close\(\)/);
  assert.match(code("lib/media/camera.ts"), /t\.stop\(\)/);
  assert.match(code("components/media/LiveCamera.tsx"), /cameraRef\.current\?\.stop\(\)/);
  assert.match(code("components/engines/ocrEngine.ts"), /terminate\(\)/);
  assert.match(code("lib/transcription/whisperProvider.ts"), /destroy\(\)/);
  assert.match(code("components/media/UploadMedia.tsx"), /dispose\(\)/);
  assert.match(code("components/call/useLiveTranscription.ts"), /dispose\(\)/);
});
