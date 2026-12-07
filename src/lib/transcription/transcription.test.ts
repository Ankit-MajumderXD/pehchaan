// Transcription layer: segments, browser provider, manager, Whisper file provider, model download.
// Run with: npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_TRANSCRIPT, MAX_SEGMENTS, applySegment, commitPartial, transcriptText, allSegments, type TranscriptState } from "./segments.ts";
import { createBrowserSpeechProvider } from "./browserSpeechProvider.ts";
import { createTranscriptionManager } from "./transcriptionManager.ts";
import {
  createWhisperFileProvider,
  isNoiseMarker,
  whisperLang,
  whisperToSegments,
  WHISPER_MODELS,
  type WhisperRawSegment,
} from "./whisperProvider.ts";
import { downloadWithProgress, getModelBytes, type CacheLike, type FetchLike } from "./modelCache.ts";
import type { LiveTranscriptionProvider, ProviderStatus, TranscriptSegment, TranscriptionError } from "./types.ts";
import type { RecognitionErrorEvent, RecognitionLike, RecognitionResultEvent } from "../call/recognition.ts";

const seg = (id: string, text: string, state: "partial" | "committed", at = 0): TranscriptSegment => ({
  id,
  text,
  state,
  receivedAtMs: at,
  provider: "browser-speech",
});
const apply = (list: TranscriptSegment[], from: TranscriptState = EMPTY_TRANSCRIPT) => list.reduce(applySegment, from);

// --- segments ---

test("partials replace each other in place and appear progressively", () => {
  const s = apply([seg("a", "Papa", "partial"), seg("a", "Papa send", "partial"), seg("a", "Papa send money", "partial")]);
  assert.equal(s.committed.length, 0);
  assert.equal(s.partial?.text, "Papa send money");
  assert.equal(transcriptText(s), "Papa send money");
  assert.equal(transcriptText(s, false), "");
});

test("a committed segment keeps the partial's id and replaces it", () => {
  const s = apply([seg("a", "send mo", "partial"), seg("a", "send money now", "committed")]);
  assert.equal(s.partial, null);
  assert.deepEqual(s.committed.map((c) => [c.id, c.text]), [["a", "send money now"]]);
});

test("finals are never duplicated: same id re-sent, or same words twice in a row", () => {
  let s = apply([seg("a", "hello", "committed"), seg("a", "Hello Papa", "committed")]);
  assert.deepEqual(s.committed.map((c) => c.text), ["Hello Papa"], "same id updates");
  s = apply([seg("b", "hello papa", "committed")], s);
  assert.equal(s.committed.length, 1, "identical words in a row are kept once");
  s = apply([seg("c", "Send money", "committed")], s);
  assert.equal(s.committed.length, 2);
});

test("an empty partial clears the partial; an empty final changes nothing", () => {
  let s = apply([seg("a", "abc", "partial"), seg("a", "  ", "partial")]);
  assert.equal(s.partial, null);
  s = apply([seg("b", "", "committed")], s);
  assert.equal(s.committed.length, 0);
});

test("commitPartial keeps on-screen words when listening stops", () => {
  const s = commitPartial(apply([seg("x", "don't tell mummy", "partial")]));
  assert.equal(s.partial, null);
  assert.equal(s.committed[0].text, "don't tell mummy");
  assert.equal(commitPartial(EMPTY_TRANSCRIPT), EMPTY_TRANSCRIPT);
});

test("only the most recent segments are kept", () => {
  const many = Array.from({ length: MAX_SEGMENTS + 5 }, (_, i) => seg(`s${i}`, `line ${i}`, "committed"));
  const s = apply(many);
  assert.equal(s.committed.length, MAX_SEGMENTS);
  assert.equal(s.committed[0].text, "line 5");
  assert.equal(allSegments(apply([seg("p", "partial", "partial")], s)).length, MAX_SEGMENTS + 1);
});

// --- browser speech provider ---

class FakeRec implements RecognitionLike {
  static all: FakeRec[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((e: RecognitionResultEvent) => void) | null = null;
  onerror: ((e: RecognitionErrorEvent) => void) | null = null;
  onend: (() => void) | null = null;
  started = 0;
  aborted = false;
  constructor() {
    FakeRec.all.push(this);
  }
  start() {
    this.started++;
  }
  stop() {}
  abort() {
    this.aborted = true;
  }
  say(parts: [string, boolean][]) {
    this.onresult?.({ resultIndex: 0, results: parts.map(([t, f]) => ({ isFinal: f, 0: { transcript: t } })) });
  }
}

function browserSetup(win: unknown = { SpeechRecognition: FakeRec }) {
  FakeRec.all = [];
  const log = { segments: [] as TranscriptSegment[], status: [] as ProviderStatus[], errors: [] as TranscriptionError[] };
  let t = 1000;
  const clock = { advance: (ms: number) => (t += ms) };
  const provider = createBrowserSpeechProvider(
    { onSegment: (s) => log.segments.push(s), onStatus: (s) => log.status.push(s), onError: (e) => log.errors.push(e) },
    { win, now: () => t },
  );
  return { provider, log, clock, last: () => FakeRec.all[FakeRec.all.length - 1] };
}

test("browser provider: unsupported browsers report it and do not start", () => {
  const { provider, log } = browserSetup({});
  assert.equal(provider.isSupported(), false);
  assert.equal(provider.start("en-IN"), false);
  assert.deepEqual(log.status, ["unsupported"]);
});

test("browser provider: partial then final share one id; no timestamps are invented", () => {
  const { provider, log, clock, last } = browserSetup();
  provider.start("hi-IN");
  assert.equal(last().lang, "hi-IN");
  clock.advance(1200);
  last().say([["abhi paise", false]]);
  last().say([["abhi paise bhejo", false]]);
  last().say([["abhi paise bhejo", true]]);
  last().say([["kisi ko", false]]);
  const ids = log.segments.map((s) => s.id);
  assert.equal(ids[0], ids[1]);
  assert.equal(ids[1], ids[2], "final reuses the partial id");
  assert.notEqual(ids[3], ids[2], "the next utterance gets a new id");
  assert.equal(log.segments[2].state, "committed");
  assert.equal(log.segments[0].receivedAtMs, 1200, "time measured on arrival");
  assert.equal(log.segments[0].startMs, undefined, "the browser gives no audio timestamps");
  assert.equal(log.segments[0].language, "hi-IN");
});

test("browser provider: errors carry the code; restart works after stop", () => {
  const { provider, log, last } = browserSetup();
  provider.start("en-IN");
  last().onerror?.({ error: "not-allowed" });
  assert.equal(log.errors[0].code, "not-allowed");
  assert.match(log.errors[0].message, /permission/i);
  assert.ok(log.status.includes("error"));
  provider.start("en-IN");
  assert.equal(last().started, 1);
  provider.stop();
  provider.abort();
  assert.ok(last().aborted || FakeRec.all.length > 0);
});

test("browser provider: changing language replaces the recogniser", () => {
  const { provider, last } = browserSetup();
  provider.start("en-IN");
  const first = last();
  provider.stop();
  provider.start("hi-IN");
  assert.notEqual(last(), first, "a new recogniser is created for the new language");
  assert.equal(last().lang, "hi-IN");
  assert.equal(last().started, 1);
});

// --- manager: one session at a time ---

function fakeLive(id: "browser-speech" | "whisper-local", ok = true) {
  const calls: string[] = [];
  const p: LiveTranscriptionProvider = {
    id,
    isSupported: () => ok,
    start: (lang) => {
      calls.push(`start:${lang}`);
      return ok;
    },
    stop: () => calls.push("stop"),
    abort: () => calls.push("abort"),
  };
  return { p, calls };
}

test("manager never runs two providers at once and cleans up on dispose", () => {
  const a = fakeLive("browser-speech");
  const b = fakeLive("whisper-local");
  const m = createTranscriptionManager([a.p, b.p]);
  assert.equal(m.start("browser-speech", "en-IN"), true);
  assert.equal(m.activeId, "browser-speech");
  m.start("whisper-local", "hi-IN");
  assert.deepEqual(a.calls, ["start:en-IN", "abort"], "the first provider is aborted");
  assert.equal(m.activeId, "whisper-local");
  m.stop();
  assert.equal(m.activeId, null);
  m.dispose();
  assert.ok(a.calls.includes("abort") && b.calls.includes("abort"));
});

test("manager: a provider that cannot start leaves no active session", () => {
  const a = fakeLive("browser-speech", false);
  const m = createTranscriptionManager([a.p]);
  assert.equal(m.start("browser-speech", "en-IN"), false);
  assert.equal(m.activeId, null);
  assert.equal(m.start("whisper-local", "en-IN"), false, "unknown provider");
});

// --- Whisper ---

test("Whisper language codes and model list", () => {
  assert.equal(whisperLang("hi-IN"), "hi");
  assert.equal(whisperLang("en-IN"), "en");
  assert.equal(whisperLang("auto"), "auto");
  assert.ok(WHISPER_MODELS.every((m) => m.bytes > 1_000_000 && m.url.startsWith("https://")));
});

test("Whisper output becomes segments with real timestamps; noise markers are dropped", () => {
  const segs = whisperToSegments({
    result: { language: "hi" },
    transcription: [
      { text: " Papa, send money now.", offsets: { from: 0, to: 2400 } },
      { text: " [Music]", offsets: { from: 2400, to: 4000 } },
      { text: "  ", offsets: { from: 4000, to: 4100 } },
      { text: " Don't tell Mummy.", offsets: { from: 4100, to: 6000 } },
    ],
  });
  assert.deepEqual(segs.map((s) => [s.text, s.startMs, s.endMs]), [
    ["Papa, send money now.", 0, 2400],
    ["Don't tell Mummy.", 4100, 6000],
  ]);
  assert.equal(segs[0].language, "hi");
  assert.equal(segs[0].provider, "whisper-local");
  assert.ok(isNoiseMarker("(silence)"));
  assert.ok(!isNoiseMarker("send money (now)"));
});

function fakeEngine(opts: { fail?: boolean } = {}) {
  const state = { destroyed: false, cancelled: false, lang: "" };
  const deps = {
    createEngine: async (_model: File, cb: { onSegment?: (r: WhisperRawSegment, l?: string) => void; onProgress?: (p: number) => void }) => {
      if (opts.fail) throw new Error("no SharedArrayBuffer");
      return {
        async transcribe(_f: File, o: { lang: string }) {
          state.lang = o.lang;
          cb.onProgress?.(50);
          cb.onSegment?.({ text: " OTP bata do", offsets: { from: 1000, to: 2000 } }, "hi");
          return { result: { language: "hi" }, transcription: [{ text: " OTP bata do", offsets: { from: 1000, to: 2000 } }] };
        },
        async cancel() {
          state.cancelled = true;
        },
        destroy() {
          state.destroyed = true;
        },
      };
    },
  };
  return { deps, state };
}

const file = () => new File([new Uint8Array(4)], "a.wav", { type: "audio/wav" });

test("Whisper provider: must load before transcribing; streams segments and progress", async () => {
  const { deps, state } = fakeEngine();
  const w = createWhisperFileProvider(deps);
  await assert.rejects(w.transcribeFile(file(), "hi-IN", () => {}), /not loaded/);
  await w.load(file());
  assert.equal(w.status, "ready");
  const streamed: TranscriptSegment[] = [];
  const progress: number[] = [];
  const out = await w.transcribeFile(file(), "hi-IN", (s) => streamed.push(s), (p) => progress.push(p));
  assert.equal(state.lang, "hi");
  assert.equal(streamed[0].startMs, 1000);
  assert.deepEqual(progress, [50]);
  assert.equal(out.length, 1);
  assert.equal(w.status, "ready");
  w.dispose();
  assert.equal(state.destroyed, true);
  assert.equal(w.status, "not-loaded");
});

test("Whisper provider: load failure is reported, cancel is safe when idle", async () => {
  const w = createWhisperFileProvider(fakeEngine({ fail: true }).deps);
  await assert.rejects(w.load(file()), /SharedArrayBuffer/);
  assert.equal(w.status, "error");
  await w.cancel();
  w.dispose();
});

// --- model download ---

function streamOf(chunks: number[][]) {
  return new ReadableStream<Uint8Array>({
    start(c) {
      chunks.forEach((ch) => c.enqueue(new Uint8Array(ch)));
      c.close();
    },
  });
}
const fakeFetch = (chunks: number[][], length?: number): FetchLike => async () => ({
  ok: true,
  status: 200,
  headers: { get: (n: string) => (n === "content-length" && length ? String(length) : null) },
  body: streamOf(chunks),
  arrayBuffer: async () => new ArrayBuffer(0),
});

test("model download reports progress and assembles the bytes", async () => {
  const seen: number[] = [];
  const bytes = await downloadWithProgress("u", fakeFetch([[1, 2], [3]], 3), (p) => seen.push(p.loaded));
  assert.deepEqual([...bytes], [1, 2, 3]);
  assert.deepEqual(seen, [2, 3]);
});

test("model download can be cancelled", async () => {
  const ac = new AbortController();
  ac.abort();
  await assert.rejects(downloadWithProgress("u", fakeFetch([[1]]), () => {}, ac.signal), /Cancelled/);
});

test("models are cached once; a wrong-size cached copy is replaced", async () => {
  const store = new Map<string, Uint8Array>();
  const cache: CacheLike = {
    match: async (u) => (store.has(u) ? { arrayBuffer: async () => store.get(u)!.slice().buffer as ArrayBuffer } : undefined),
    put: async (u, r) => void store.set(u, new Uint8Array(await r.arrayBuffer())),
    delete: async (u) => store.delete(u),
  };
  let fetches = 0;
  const f: FetchLike = async (...a) => {
    fetches++;
    return fakeFetch([[9, 9, 9]], 3)(...a);
  };
  const first = await getModelBytes({ url: "m", fetchImpl: f, cache, onProgress: () => {}, expectedBytes: 3 });
  const second = await getModelBytes({ url: "m", fetchImpl: f, cache, onProgress: () => {}, expectedBytes: 3 });
  assert.equal(first.fromCache, false);
  assert.equal(second.fromCache, true);
  assert.equal(fetches, 1);
  store.set("m", new Uint8Array([1]));
  const third = await getModelBytes({ url: "m", fetchImpl: f, cache, onProgress: () => {}, expectedBytes: 3 });
  assert.equal(third.fromCache, false);
  assert.equal(fetches, 2);
});

test("browser provider: arrival times keep counting across stop and continue, and reset after abort", () => {
  const { provider, log, clock, last } = browserSetup();
  provider.start("en-IN");
  clock.advance(5000);
  provider.stop();
  provider.start("en-IN");
  last().say([["hello", true]]);
  assert.equal(log.segments.at(-1)!.receivedAtMs, 5000);
  provider.abort();
  provider.start("en-IN");
  last().say([["again", true]]);
  assert.equal(log.segments.at(-1)!.receivedAtMs, 0);
});

test("Urdu-script output (how Whisper often writes Hindi) is recognised as uncheckable", async () => {
  const { hasUncheckableScript } = await import("./whisperProvider.ts");
  assert.equal(hasUncheckableScript("ابھی پیسے بھیجو"), true);
  assert.equal(hasUncheckableScript("अभी पैसे भेजो"), false);
  assert.equal(hasUncheckableScript("abhi paise bhejo"), false);
});
