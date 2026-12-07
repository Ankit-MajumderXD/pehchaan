// Microphone meter lifecycle with fake browser APIs: permission, cleanup, restarts and races.
// Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  browserMicEnv,
  createMicMeter,
  describeMeterFailure,
  failureFromError,
  type AnalyserLike,
  type AudioContextLike,
  type MicMeterEnv,
  type StreamLike,
} from "./micMeter.ts";

type FakeTrack = { stopped: boolean; stop(): void };

function fakeEnv(opts: { deny?: string; samples?: number[]; suspended?: boolean } = {}) {
  const tracks: FakeTrack[] = [];
  const contexts: (AudioContextLike & { closed: boolean; resumed: boolean })[] = [];
  let resolveGum: ((s: StreamLike) => void) | null = null;
  let manual = false;
  let calls = 0;

  const makeStream = (): StreamLike => {
    const t: FakeTrack = {
      stopped: false,
      stop() {
        this.stopped = true;
      },
    };
    tracks.push(t);
    return { getTracks: () => [t] };
  };

  const env: MicMeterEnv = {
    getUserMedia: () => {
      calls++;
      if (opts.deny) return Promise.reject(Object.assign(new Error("x"), { name: opts.deny }));
      if (manual) return new Promise((r) => (resolveGum = r));
      return Promise.resolve(makeStream());
    },
    createContext: () => {
      const analyser: AnalyserLike = {
        fftSize: 0,
        smoothingTimeConstant: 0,
        getByteTimeDomainData(a) {
          const s = opts.samples ?? [128];
          for (let i = 0; i < a.length; i++) a[i] = s[i % s.length];
        },
        disconnect() {},
      };
      const ctx = {
        state: opts.suspended ? "suspended" : "running",
        closed: false,
        resumed: false,
        createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
        createAnalyser: () => analyser,
        async resume() {
          ctx.resumed = true;
          ctx.state = "running";
        },
        async close() {
          ctx.closed = true;
          ctx.state = "closed";
        },
      };
      contexts.push(ctx);
      return ctx;
    },
  };

  return {
    env,
    tracks,
    contexts,
    get calls() {
      return calls;
    },
    holdPermission() {
      manual = true;
    },
    grant() {
      resolveGum?.(makeStream());
    },
  };
}

test("missing browser APIs report 'unsupported' and never ask for the microphone", async () => {
  const meter = createMicMeter({});
  assert.deepEqual(await meter.start(), { ok: false, reason: "unsupported" });
  assert.equal(meter.active, false);
  assert.equal(meter.read(), 0);
  assert.deepEqual(browserMicEnv(undefined), {});
  assert.deepEqual(browserMicEnv({ navigator: {} }), {});
});

test("permission denied is reported in plain words and nothing is left running", async () => {
  const f = fakeEnv({ deny: "NotAllowedError" });
  const meter = createMicMeter(f.env);
  assert.deepEqual(await meter.start(), { ok: false, reason: "denied" });
  assert.equal(meter.active, false);
  assert.equal(f.contexts.length, 0);
  assert.match(describeMeterFailure("denied"), /paste a message/i);
});

test("getUserMedia errors map to clear reasons", () => {
  assert.equal(failureFromError({ name: "NotAllowedError" }), "denied");
  assert.equal(failureFromError({ name: "SecurityError" }), "denied");
  assert.equal(failureFromError({ name: "NotFoundError" }), "no-device");
  assert.equal(failureFromError({ name: "NotReadableError" }), "busy");
  assert.equal(failureFromError(new Error("odd")), "error");
  assert.equal(failureFromError(null), "error");
});

test("start measures real input; stop ends every track and closes the audio context", async () => {
  const loud = Array.from({ length: 16 }, (_, i) => (i % 2 ? 40 : 216));
  const f = fakeEnv({ samples: loud });
  const meter = createMicMeter(f.env);
  assert.deepEqual(await meter.start(), { ok: true });
  assert.equal(meter.active, true);
  assert.ok(meter.read() > 0.5);
  meter.stop();
  assert.equal(meter.active, false);
  assert.equal(meter.read(), 0);
  assert.ok(f.tracks.every((t) => t.stopped));
  assert.ok(f.contexts.every((c) => c.closed));
});

test("silence reads as zero", async () => {
  const f = fakeEnv({ samples: [128] });
  const meter = createMicMeter(f.env);
  await meter.start();
  assert.equal(meter.read(), 0);
  meter.stop();
});

test("a suspended audio context is resumed", async () => {
  const f = fakeEnv({ suspended: true });
  const meter = createMicMeter(f.env);
  await meter.start();
  assert.equal(f.contexts[0].resumed, true);
  meter.stop();
});

test("stop and restart: the old tracks and context are released, a new session starts", async () => {
  const f = fakeEnv();
  const meter = createMicMeter(f.env);
  await meter.start();
  meter.stop();
  await meter.start();
  assert.equal(meter.active, true);
  assert.equal(f.tracks.length, 2);
  assert.equal(f.tracks[0].stopped, true);
  assert.equal(f.tracks[1].stopped, false);
  assert.equal(f.contexts[0].closed, true);
  meter.stop();
  assert.ok(f.tracks.every((t) => t.stopped));
});

test("starting twice without stopping does not leak the first microphone stream", async () => {
  const f = fakeEnv();
  const meter = createMicMeter(f.env);
  await meter.start();
  await meter.start();
  assert.equal(f.tracks[0].stopped, true);
  assert.equal(f.contexts[0].closed, true);
  meter.stop();
});

test("stopping while the permission prompt is open releases the stream when it arrives", async () => {
  const f = fakeEnv();
  f.holdPermission();
  const meter = createMicMeter(f.env);
  const pending = meter.start();
  meter.stop();
  f.grant();
  const r = await pending;
  assert.equal(r.ok, false);
  assert.equal(meter.active, false);
  assert.equal(f.tracks.length, 1);
  assert.equal(f.tracks[0].stopped, true, "the late stream's track is stopped");
  assert.equal(f.contexts.length, 0, "no audio context is created");
});

test("stop is safe to call before start and more than once", () => {
  const meter = createMicMeter(fakeEnv().env);
  meter.stop();
  meter.stop();
  assert.equal(meter.active, false);
});
