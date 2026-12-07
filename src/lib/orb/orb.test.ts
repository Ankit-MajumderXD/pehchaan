// Voice orb: state machine, honest copy, sound-level maths and the animation loop's cleanup.
// Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_PARAMS,
  ORB_COPY,
  deriveOrbState,
  nextVoiceState,
  rmsFromBytes,
  rmsToLevel,
  smoothLevel,
  stepParams,
  targetParams,
  toneFor,
  type OrbInput,
} from "./orbModel.ts";
import { createFrameLoop, type FrameScheduler } from "./frameLoop.ts";

const base: OrbInput = {
  supported: true,
  blocked: false,
  listening: false,
  simulating: false,
  meterActive: false,
  voice: false,
  processing: false,
  risk: null,
};
const orb = (over: Partial<OrbInput>) => deriveOrbState({ ...base, ...over });

// --- state machine ---

test("idle: calm and ready", () => {
  const s = orb({});
  assert.equal(s.activity, "idle");
  assert.equal(s.tone, "calm");
  assert.equal(s.title, "Ready when you are.");
});

test("listening without a working sound meter never claims speech or silence", () => {
  const s = orb({ listening: true, meterActive: false, voice: true });
  assert.equal(s.activity, "listening");
  assert.equal(s.title, "I'm listening.");
  assert.equal(s.detail, "Speak naturally. I'm here with you.");
});

test("real microphone input switches between speaking and silence", () => {
  assert.equal(orb({ listening: true, meterActive: true, voice: true }).activity, "speaking");
  assert.equal(orb({ listening: true, meterActive: true, voice: false }).activity, "silence");
});

test("processing has priority over listening and shows the checking message", () => {
  const s = orb({ processing: true, risk: "LOW" });
  assert.equal(s.activity, "processing");
  assert.equal(s.title, "Checking the conversation...");
});

test("risk changes only the tone: MEDIUM/HIGH warm, CRITICAL deeper, LOW calm", () => {
  assert.equal(toneFor(null), "calm");
  assert.equal(toneFor("LOW"), "calm");
  assert.equal(toneFor("MEDIUM"), "warning");
  assert.equal(toneFor("HIGH"), "warning");
  assert.equal(toneFor("CRITICAL"), "critical");
  const s = orb({ listening: true, meterActive: true, voice: true, risk: "CRITICAL" });
  assert.equal(s.activity, "speaking", "motion keeps following the audio");
  assert.equal(s.tone, "critical");
  assert.equal(s.detail, ORB_COPY.critical);
});

test("microphone blocked: unavailable, and never says it is listening", () => {
  const s = orb({ blocked: true });
  assert.equal(s.activity, "unavailable");
  assert.ok(!/listening/i.test(s.title));
  assert.match(s.detail, /paste a message/i);
});

test("unsupported browser: unavailable with the paste-a-message alternative", () => {
  const s = orb({ supported: false });
  assert.equal(s.activity, "unavailable");
  assert.match(s.detail, /paste a message/i);
});

test("a simulated call still plays in a browser without speech recognition", () => {
  const s = orb({ supported: false, simulating: true });
  assert.equal(s.activity, "listening");
  assert.match(s.title, /simulated/i);
});

test("after listening stops with words, the orb points to the advice", () => {
  const s = orb({ risk: "HIGH" });
  assert.equal(s.activity, "idle");
  assert.equal(s.tone, "warning");
  assert.equal(s.title, ORB_COPY.reviewed.title);
});

test("orb copy never claims voice-clone detection or call interception", () => {
  const all = JSON.stringify(ORB_COPY).toLowerCase();
  assert.ok(!/clone|deepfake|intercept|record/.test(all));
});

// --- sound level ---

test("RMS of 8-bit samples: silence is 0, full swing is about 1", () => {
  assert.equal(rmsFromBytes([]), 0);
  assert.equal(rmsFromBytes(new Uint8Array(64).fill(128)), 0);
  const loud = Uint8Array.from({ length: 64 }, (_, i) => (i % 2 ? 0 : 255));
  assert.ok(rmsFromBytes(loud) > 0.98);
});

test("level uses a decibel scale and stays between 0 and 1", () => {
  assert.equal(rmsToLevel(0), 0);
  assert.equal(rmsToLevel(Number.NaN), 0);
  assert.equal(rmsToLevel(0.0001), 0); // -80 dB
  assert.equal(rmsToLevel(1), 1);
  const mid = rmsToLevel(0.05); // about -26 dB
  assert.ok(mid > 0.4 && mid < 0.9, String(mid));
});

test("smoothing rises quickly and falls slowly, independent of frame rate", () => {
  const up = smoothLevel(0, 1, 50);
  const down = 1 - smoothLevel(1, 0, 50);
  assert.ok(up > down, "attack is faster than release");
  // Two 16 ms frames land where one 32 ms frame does.
  const twoSteps = smoothLevel(smoothLevel(0, 1, 16), 1, 16);
  assert.ok(Math.abs(twoSteps - smoothLevel(0, 1, 32)) < 1e-9);
  assert.equal(smoothLevel(0.5, 0.5, 1000), 0.5);
});

test("voice detection uses hysteresis and a hold, so it does not flicker", () => {
  let v = { voice: false, lastLoudAt: 0 };
  v = nextVoiceState(v, 0.2, 0);
  assert.equal(v.voice, false, "a quiet sound does not start it");
  v = nextVoiceState(v, 0.5, 100);
  assert.equal(v.voice, true);
  v = nextVoiceState(v, 0.05, 600);
  assert.equal(v.voice, true, "held through a short pause");
  v = nextVoiceState(v, 0.05, 1400);
  assert.equal(v.voice, false, "off after the hold");
});

// --- motion ---

test("only real microphone level changes the waves, and only while listening", () => {
  assert.deepEqual(targetParams("idle", 1), targetParams("idle", 0));
  assert.deepEqual(targetParams("listening", 1), targetParams("listening", 0));
  assert.deepEqual(targetParams("processing", 1), targetParams("processing", 0));
  assert.ok(targetParams("speaking", 1).amplitude > targetParams("speaking", 0).amplitude);
  assert.ok(targetParams("speaking", 1).speed > targetParams("speaking", 0).speed);
});

test("silence is calmer than speaking; processing converges; unavailable is muted and still", () => {
  assert.ok(targetParams("silence", 0).amplitude < targetParams("speaking", 0).amplitude);
  assert.ok(targetParams("silence", 0).speed < targetParams("listening", 0).speed);
  assert.equal(targetParams("processing", 0).converge, 1);
  const u = targetParams("unavailable", 0);
  assert.equal(u.mute, 1);
  assert.equal(u.ribbon, 0);
});

test("motion eases towards the target instead of jumping", () => {
  const target = targetParams("speaking", 1);
  const step = stepParams(INITIAL_PARAMS, target, 16);
  assert.ok(step.amplitude > INITIAL_PARAMS.amplitude && step.amplitude < target.amplitude);
  const settled = stepParams(INITIAL_PARAMS, target, 100_000);
  assert.ok(Math.abs(settled.amplitude - target.amplitude) < 1e-6);
});

// --- animation loop cleanup ---

function fakeScheduler() {
  let next = 1;
  const pending = new Map<number, (t: number) => void>();
  const s: FrameScheduler & { pending: typeof pending; flush: (t: number) => void } = {
    pending,
    request(cb) {
      const id = next++;
      pending.set(id, cb);
      return id;
    },
    cancel(id) {
      pending.delete(id);
    },
    flush(t) {
      const due = [...pending.entries()];
      pending.clear();
      for (const [, cb] of due) cb(t);
    },
  };
  return s;
}

test("the frame loop leaves no frame pending after stop", () => {
  const s = fakeScheduler();
  const frames: number[] = [];
  const loop = createFrameLoop(s, (_t, dt) => frames.push(dt));
  loop.start();
  loop.start(); // starting twice does not double the frames
  assert.equal(s.pending.size, 1);
  s.flush(100);
  s.flush(116);
  assert.equal(frames.length, 2);
  assert.equal(frames[1], 16);
  loop.stop();
  assert.equal(s.pending.size, 0);
  assert.equal(loop.running, false);
  s.flush(132);
  assert.equal(frames.length, 2);
});

test("a long pause (hidden tab) does not make the animation jump", () => {
  const s = fakeScheduler();
  const frames: number[] = [];
  const loop = createFrameLoop(s, (_t, dt) => frames.push(dt));
  loop.start();
  s.flush(0);
  s.flush(5000);
  assert.equal(frames[1], 64);
  loop.stop();
});

test("the frame loop can stop itself from inside a frame and restart later", () => {
  const s = fakeScheduler();
  let count = 0;
  const loop = createFrameLoop(s, () => {
    count++;
    loop.stop();
  });
  loop.start();
  s.flush(0);
  assert.equal(count, 1);
  assert.equal(s.pending.size, 0);
  loop.start();
  assert.equal(s.pending.size, 1);
  loop.stop();
});
