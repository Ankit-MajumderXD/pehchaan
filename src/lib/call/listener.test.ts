// Tests the microphone controller with a fake SpeechRecognition. Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { createListener } from "./listener.ts";
import type { RecognitionLike, RecognitionResultEvent, RecognitionErrorEvent } from "./recognition.ts";

class FakeRecognition implements RecognitionLike {
  static instances: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((e: RecognitionResultEvent) => void) | null = null;
  onerror: ((e: RecognitionErrorEvent) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  stopped = false;
  constructor() {
    FakeRecognition.instances.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
  abort() {
    this.stopped = true;
  }
  say(parts: [string, boolean][]) {
    this.onresult?.({
      resultIndex: 0,
      results: parts.map(([transcript, isFinal]) => ({ isFinal, 0: { transcript } })),
    });
  }
}

function setup(clock = { t: 0 }) {
  FakeRecognition.instances = [];
  const log = { finals: [] as string[], interims: [] as string[], errors: [] as string[] };
  const listener = createListener(
    FakeRecognition,
    ["en-IN", "en-US"],
    {
      onFinal: (t) => log.finals.push(t),
      onInterim: (t) => log.interims.push(t),
      onError: (m) => log.errors.push(m),
    },
    () => clock.t,
  );
  const last = () => FakeRecognition.instances[FakeRecognition.instances.length - 1];
  return { listener, log, last, clock };
}

test("starts in Indian English with live results", () => {
  const { listener, last } = setup();
  listener.start();
  assert.equal(last().lang, "en-IN");
  assert.equal(last().continuous, true);
  assert.equal(last().interimResults, true);
  assert.equal(last().started, true);
});

test("passes final and interim words through", () => {
  const { listener, log, last } = setup();
  listener.start();
  last().say([["Hello Papa", true], ["send mo", false]]);
  assert.deepEqual(log.finals, ["Hello Papa"]);
  assert.deepEqual(log.interims, ["send mo"]);
});

test("restarts quietly when the browser ends after a pause", () => {
  const { listener, log, last, clock } = setup();
  listener.start();
  const first = last();
  clock.t = 10_000;
  first.onend?.();
  assert.notEqual(last(), first);
  assert.equal(last().started, true);
  assert.deepEqual(log.errors, []);
});

test("gives up with a message if the browser keeps ending at once", () => {
  const { listener, log, last } = setup();
  listener.start();
  for (let i = 0; i < 3; i++) last().onend?.();
  assert.equal(log.errors.length, 1);
});

test("falls back to the next language if en-IN is not supported", () => {
  const { listener, log, last, clock } = setup();
  listener.start();
  last().onerror?.({ error: "language-not-supported" });
  clock.t = 5000;
  last().onend?.();
  assert.equal(last().lang, "en-US");
  assert.deepEqual(log.errors, []);
});

test("permission blocked stops listening with a plain message", () => {
  const { listener, log, last } = setup();
  listener.start();
  last().onerror?.({ error: "not-allowed" });
  assert.match(log.errors[0], /permission/i);
  const count = FakeRecognition.instances.length;
  last().onend?.();
  assert.equal(FakeRecognition.instances.length, count, "no restart after a real error");
});

test("silence errors are ignored", () => {
  const { listener, log, last } = setup();
  listener.start();
  last().onerror?.({ error: "no-speech" });
  assert.deepEqual(log.errors, []);
});

test("stop does not restart, and late words are still delivered", () => {
  const { listener, log, last } = setup();
  listener.start();
  const rec = last();
  listener.stop();
  assert.equal(rec.stopped, true);
  rec.say([["last words", true]]);
  rec.onend?.();
  assert.equal(FakeRecognition.instances.length, 1);
  assert.deepEqual(log.finals, ["last words"]);
});

test("abort drops pending words", () => {
  const { listener, log, last } = setup();
  listener.start();
  const rec = last();
  listener.abort();
  rec.say([["late", true]]);
  assert.deepEqual(log.finals, []);
});

test("a constructor that throws is reported, not thrown", () => {
  const errors: string[] = [];
  const Broken = class {
    constructor() {
      throw new Error("boom");
    }
  } as unknown as new () => RecognitionLike;
  const listener = createListener(Broken, ["en-IN"], {
    onFinal: () => {},
    onInterim: () => {},
    onError: (m) => errors.push(m),
  });
  assert.doesNotThrow(() => listener.start());
  assert.equal(errors.length, 1);
});

test("sets the chosen language (Hindi) on the recognition object before it starts", () => {
  FakeRecognition.instances = [];
  let langAtStart = "";
  class Recorder extends FakeRecognition {
    start() {
      langAtStart = this.lang;
      super.start();
    }
  }
  const listener = createListener(Recorder, ["hi-IN"], { onFinal() {}, onInterim() {}, onError() {} });
  listener.start();
  assert.equal(langAtStart, "hi-IN");
});

test("tells the person when the browser cannot listen in Hindi", () => {
  FakeRecognition.instances = [];
  const errors: string[] = [];
  const listener = createListener(FakeRecognition, ["hi-IN"], { onFinal() {}, onInterim() {}, onError: (m) => errors.push(m) });
  listener.start();
  FakeRecognition.instances[0].onerror?.({ error: "language-not-supported" });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /cannot listen in Hindi/);
});

test("errors pass the browser's error code, so the page can tell a blocked microphone apart", () => {
  FakeRecognition.instances = [];
  const codes: string[] = [];
  const listener = createListener(FakeRecognition, ["en-IN"], {
    onFinal() {},
    onInterim() {},
    onError: (_m, code) => codes.push(code),
  });
  listener.start();
  FakeRecognition.instances[0].onerror?.({ error: "audio-capture" });
  assert.deepEqual(codes, ["audio-capture"]);
  listener.start();
  for (let i = 0; i < 3; i++) FakeRecognition.instances[FakeRecognition.instances.length - 1].onend?.();
  assert.deepEqual(codes, ["audio-capture", "stopped"]);
});
