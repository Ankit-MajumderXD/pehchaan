// Live Demo Lab: scenarios through the real engine, progressive transcript, playback controls,
// auto-stop, voice fallback and cleanup. Uses a fake clock and a fake voice. Run with: npm test
// Note: these tests check the SIMULATED transcript engine. They say nothing about real speech recognition.

import { test } from "node:test";
import assert from "node:assert/strict";
import { DEMO_SCENARIOS, SIMULATED_LABEL, getScenario } from "./scenarios.ts";
import { createDemoPlayer, msPerWordFor, splitWords, toScript, toSpoken, wordsAt, type Clock, type DemoStatus, type DemoVoice, type VoiceHandlers } from "./player.ts";
import { analyseDemo, noticeFor, reachedCritical } from "./analysis.ts";
import { isHindiVoice, rankVoices, speechSettings, STYLE_SETTINGS } from "./voices.ts";
import { EMPTY_TRANSCRIPT, applySegment, type TranscriptState } from "../transcription/segments.ts";
import type { TranscriptSegment } from "../transcription/types.ts";
import { scoreText } from "../rules/score.ts";

// --- fakes ---

function fakeClock() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const clock: Clock & { advance(ms: number): void; pending(): number } = {
    now: () => now,
    setTimeout(fn, ms) {
      const id = next++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let due: [number, { at: number; fn: () => void }] | null = null;
        for (const e of timers) if (e[1].at <= end && (!due || e[1].at < due[1].at || (e[1].at === due[1].at && e[0] < due[0]))) due = e;
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
    pending: () => timers.size,
  };
  return clock;
}

type FakeVoice = DemoVoice & { spoken: string[]; cancels: number; current: VoiceHandlers | null; end(): void; boundary(i: number): void; fail(m: string): void };
function fakeVoice(opts: { refuse?: boolean } = {}): FakeVoice {
  const v: FakeVoice = {
    spoken: [],
    cancels: 0,
    current: null,
    speak(text, h) {
      if (opts.refuse) return false;
      v.spoken.push(text);
      v.current = h;
      return true;
    },
    cancel() {
      v.cancels++;
      // Browsers fire onend/onerror for a cancelled utterance: the player must ignore it.
      const h = v.current;
      v.current = null;
      h?.onEnd();
    },
    end() {
      const h = v.current;
      v.current = null;
      h?.onEnd();
    },
    boundary(i) {
      v.current?.onBoundary?.(i);
    },
    fail(m) {
      const h = v.current;
      v.current = null;
      h?.onError(m);
    },
  };
  return v;
}

function harness(scenarioId: string, opts: { voice?: DemoVoice | null; autoStop?: boolean } = {}) {
  const scenario = getScenario(scenarioId)!;
  const clock = fakeClock();
  let transcript: TranscriptState = EMPTY_TRANSCRIPT;
  const segments: TranscriptSegment[] = [];
  const statuses: DemoStatus[] = [];
  const problems: string[] = [];
  let words = 0;
  const player = createDemoPlayer(scenario.script, {
    voice: opts.voice === undefined ? null : opts.voice,
    clock,
    msPerWord: 300,
    sentenceGapMs: 400,
    idPrefix: scenario.id,
    shouldStop: opts.autoStop ? () => reachedCritical(scoreText(analyseDemo(transcript).text)) : undefined,
    events: {
      onSegment: (s) => {
        segments.push(s);
        transcript = applySegment(transcript, s);
      },
      onStatus: (s) => statuses.push(s),
      onWord: () => words++,
      onVoiceProblem: (m) => problems.push(m),
    },
  });
  return { scenario, clock, player, segments, statuses, problems, get transcript() { return transcript; }, get words() { return words; } };
}

const runToEnd = (h: ReturnType<typeof harness>) => h.clock.advance(120_000);

// --- scenarios through the real engine ---

test("five scenarios, each complete and labelled as simulated", () => {
  assert.equal(DEMO_SCENARIOS.length, 5);
  for (const s of DEMO_SCENARIOS) {
    assert.ok(s.name && s.caller && s.script.length > 0 && s.precautions.length > 0, s.id);
    assert.ok(["en-IN", "hi-IN", "hinglish"].includes(s.language));
    assert.ok(["natural", "synthetic"].includes(s.voiceStyle));
  }
  assert.equal(SIMULATED_LABEL, "SIMULATED DEMO AUDIO — NOT A REAL CALL");
  assert.equal(getScenario("missing"), undefined);
});

for (const s of DEMO_SCENARIOS) {
  test(`scenario "${s.name}": the real engine finds the expected signs and level on the full script`, () => {
    const h = harness(s.id);
    h.player.start();
    runToEnd(h);
    assert.equal(h.player.status, "completed");
    const a = analyseDemo(h.transcript);
    assert.ok(s.expectedRisk.includes(a.result.riskLevel), `${s.id}: ${a.result.riskLevel}`);
    for (const stage of s.expectedStages) assert.ok(a.result.stages.includes(stage), `${s.id} missing ${stage}`);
    // The demo analysis is exactly the engine's result for the same words.
    assert.deepEqual(a.result, scoreText(s.script.join("\n")));
  });
}

test("the safe conversation stays LOW: protective OTP advice is not a warning", () => {
  const h = harness("safe", { autoStop: true });
  h.player.start();
  runToEnd(h);
  const a = analyseDemo(h.transcript);
  assert.equal(a.result.riskLevel, "LOW");
  assert.deepEqual(a.result.stages, []);
  assert.equal(a.alert, null);
  assert.deepEqual(a.guidance, []);
  assert.equal(h.player.status, "completed", "auto-stop never fires");
});

// --- progressive transcript ---

test("the transcript appears word by word, not all at once, as partial then committed segments", () => {
  const h = harness("fake-bank");
  h.player.start();
  h.clock.advance(300);
  const first = h.segments.filter((s) => s.id === "fake-bank-1");
  assert.ok(first.length >= 1 && first.length < 4);
  assert.equal(first[0].text, "Hello");
  assert.equal(first[0].state, "partial");
  assert.equal(first[0].provider, "demo-simulated");
  h.clock.advance(3000);
  const committed = h.segments.find((s) => s.id === "fake-bank-1" && s.state === "committed");
  assert.equal(committed?.text, h.scenario.script[0]);
  // Never the whole script in one segment.
  assert.ok(h.segments.every((s) => !s.text.includes("Don't disconnect") || s.id === "fake-bank-4"));
  runToEnd(h);
  assert.equal(h.transcript.committed.length, h.scenario.script.length);
  assert.equal(h.transcript.partial, null);
});

test("detection updates live: warnings appear as soon as the words are revealed", () => {
  const h = harness("fake-bank");
  h.player.start();
  h.clock.advance(2600); // the first sentence ("...calling from your bank's security department.")
  const early = analyseDemo(h.transcript);
  assert.ok(early.result.stages.includes("AUTHORITY"));
  assert.ok(!early.result.stages.includes("SECRECY"), "not yet said");
  runToEnd(h);
  const late = analyseDemo(h.transcript);
  assert.ok(late.result.stages.includes("SECRECY"));
  assert.ok(late.timeline.length >= early.timeline.length);
});

test("timeline events update in place: partial words becoming final never duplicate an alert", () => {
  const h = harness("fake-bank");
  h.player.start();
  runToEnd(h);
  const a = analyseDemo(h.transcript);
  const stages = a.timeline.map((e) => e.stage);
  assert.equal(new Set(stages).size, stages.length);
  assert.ok(a.timeline.every((e) => !e.partial));
});

test("friendly notices name what was found, with the exact words", () => {
  const h = harness("fake-bank");
  h.player.start();
  runToEnd(h);
  const msgs = analyseDemo(h.transcript).notices.map((n) => n.message);
  assert.ok(msgs.includes("Possible account-threat language detected."));
  assert.ok(msgs.includes("Sensitive credential request detected."));
  assert.ok(msgs.includes("Secrecy and isolation language detected."));
  assert.ok(analyseDemo(h.transcript).notices.every((n) => n.quote.length > 0));
  assert.equal(noticeFor({ stage: "URGENCY" } as never), "Pressure to act immediately detected.");
});

test("guidance explains what to do for each scenario, and what could not be verified", () => {
  const ids = (id: string) => {
    const h = harness(id);
    h.player.start();
    runToEnd(h);
    return analyseDemo(h.transcript).guidance.map((g) => g.id);
  };
  assert.ok(ids("fake-bank").includes("otp") && ids("fake-bank").includes("bank") && ids("fake-bank").includes("account-threat"));
  assert.ok(ids("police").includes("police") && ids("police").includes("money") && ids("police").includes("secrecy"));
  assert.ok(ids("family-emergency").includes("family"));
  assert.ok(ids("hinglish-upi").includes("upi-pin"));
  const h = harness("police");
  h.player.start();
  runToEnd(h);
  const a = analyseDemo(h.transcript);
  assert.ok(a.notVerified.some((n) => /voice cloning/.test(n)));
  assert.ok(a.guidance.every((g) => g.detected && g.why && g.action));
  assert.ok(!JSON.stringify(a.guidance).toLowerCase().includes("proven"));
});

// --- controls ---

test("pause stops progress; resume continues from the next unspoken word", () => {
  const voice = fakeVoice();
  const h = harness("police", { voice });
  h.player.start();
  h.clock.advance(1000);
  const before = h.player.progress.spokenWords;
  h.player.pause();
  assert.equal(h.player.status, "paused");
  assert.ok(voice.cancels >= 1, "speech cancelled");
  h.clock.advance(10_000);
  assert.equal(h.player.progress.spokenWords, before, "nothing moves while paused");
  h.player.resume();
  assert.equal(h.player.status, "playing");
  const resumedText = voice.spoken[voice.spoken.length - 1];
  const firstSentence = splitWords(h.scenario.script[0]);
  assert.equal(resumedText, firstSentence.slice(before).join(" "), "speaks only the rest of the sentence");
});

test("stop ends playback and keeps what was shown; replay starts over", () => {
  const h = harness("fake-bank");
  h.player.start();
  h.clock.advance(2000);
  h.player.stop();
  assert.equal(h.player.status, "stopped");
  const shown = h.segments.length;
  h.clock.advance(20_000);
  assert.equal(h.segments.length, shown, "no more words after stop");
  assert.equal(h.clock.pending(), 0, "no timers left");
  h.player.start();
  assert.equal(h.player.status, "playing");
  assert.equal(h.player.progress.spokenWords, 0);
  runToEnd(h);
  assert.equal(h.player.status, "completed");
});

test("only one demo plays at a time: starting another stops the first", () => {
  const a = harness("fake-bank");
  const b = harness("police");
  a.player.start();
  a.clock.advance(1000);
  b.player.start();
  assert.equal(a.player.status, "stopped");
  assert.equal(b.player.status, "playing");
  b.player.stop();
});

test("switching scenarios (stop, then start another player) leaves nothing running", () => {
  const voice = fakeVoice();
  const a = harness("fake-bank", { voice });
  a.player.start();
  a.clock.advance(800);
  a.player.stop();
  assert.equal(a.clock.pending(), 0);
  const before = a.segments.length;
  voice.end(); // a late end event from the cancelled utterance
  a.clock.advance(5000);
  assert.equal(a.segments.length, before);
});

// --- voice ---

test("with a voice: boundary events move the text forward and the voice's end commits the sentence", () => {
  const voice = fakeVoice();
  const h = harness("family-emergency", { voice });
  h.player.start();
  assert.equal(voice.spoken[0], h.scenario.script[0]);
  voice.boundary(h.scenario.script[0].indexOf("money"));
  const partial = h.segments[h.segments.length - 1];
  assert.match(partial.text, /money$/);
  h.clock.advance(100_000); // timer reaches the end of the words but waits for the voice...
  voice.end();
  h.clock.advance(1000);
  assert.ok(h.segments.some((s) => s.id === "family-emergency-1" && s.state === "committed"));
});

test("if the voice never reports the end, the demo carries on anyway", () => {
  const voice = fakeVoice();
  const h = harness("safe", { voice });
  h.player.start();
  h.clock.advance(200_000);
  assert.equal(h.player.status, "completed");
});

test("speech unavailable: the demo runs on the transcript alone and says so", () => {
  const refusing = harness("safe", { voice: fakeVoice({ refuse: true }) });
  refusing.player.start();
  runToEnd(refusing);
  assert.equal(refusing.player.status, "completed");
  assert.ok(refusing.problems.length >= 1);
  const failing = fakeVoice();
  const h = harness("police", { voice: failing });
  h.player.start();
  failing.fail("synthesis-failed");
  runToEnd(h);
  assert.equal(h.player.status, "completed");
  assert.deepEqual(h.problems, ["synthesis-failed"]);
  const silent = harness("police", { voice: null });
  silent.player.start();
  runToEnd(silent);
  assert.equal(silent.player.status, "completed");
});

// --- auto-stop ---

test("auto-stop: playback stops as soon as the engine reaches CRITICAL", () => {
  const voice = fakeVoice();
  const h = harness("fake-bank", { voice, autoStop: true });
  h.player.start();
  for (let i = 0; i < 400 && h.player.status === "playing"; i++) {
    h.clock.advance(300);
    if (voice.current) voice.end();
  }
  assert.equal(h.player.status, "auto-stopped");
  const a = analyseDemo(h.transcript);
  assert.equal(a.result.riskLevel, "CRITICAL");
  assert.ok(h.player.progress.spokenWords < h.player.progress.totalWords, "stopped before the end of the script");
  assert.ok(voice.cancels >= 1, "speech cancelled");
  assert.equal(h.clock.pending(), 0);
  assert.equal(h.transcript.partial, null, "the words so far are kept");
});

test("auto-stop off: the full script plays", () => {
  const h = harness("fake-bank", { autoStop: false });
  h.player.start();
  runToEnd(h);
  assert.equal(h.player.status, "completed");
});

// --- helpers ---

test("word timing helpers", () => {
  assert.deepEqual(splitWords("  a  b c "), ["a", "b", "c"]);
  assert.equal(wordsAt(["Tell", "me", "your", "OTP"], 0), 1);
  assert.equal(wordsAt(["Tell", "me", "your", "OTP"], 8), 3);
  assert.equal(wordsAt(["Tell", "me"], 99), 2);
  assert.ok(msPerWordFor(1.2) < msPerWordFor(1) && msPerWordFor(1) < msPerWordFor(0.8));
});

test("voices: best match for the language, with a clear fallback when it is not installed", () => {
  const voices = [
    { name: "Google US English", lang: "en-US" },
    { name: "Rishi", lang: "en-IN", localService: true },
    { name: "Lekha", lang: "hi-IN", localService: true },
    { name: "Thomas", lang: "fr-FR" },
  ];
  assert.equal(rankVoices(voices, "en-IN").voices[0].name, "Rishi");
  assert.equal(rankVoices(voices, "hi-IN").voices[0].name, "Lekha");
  // Hinglish has a Devanagari version, so a Hindi voice comes first; without one, Indian English does.
  assert.equal(rankVoices(voices, "hinglish").voices[0].name, "Lekha");
  assert.equal(rankVoices(voices, "hinglish", false).voices[0].name, "Rishi");
  assert.ok(!rankVoices(voices, "en-IN").voices.some((v) => v.lang === "fr-FR"));
  const noHindi = rankVoices([{ name: "Samantha", lang: "en-US" }], "hi-IN");
  assert.equal(noHindi.fallback, true);
  assert.equal(noHindi.voices[0].name, "Samantha");
  assert.equal(rankVoices([], "en-IN").voices.length, 0);
});

test("presentation styles change pitch and pace only", () => {
  assert.ok(speechSettings("synthetic", 1).pitch < speechSettings("natural", 1).pitch);
  assert.equal(speechSettings("natural", 1.2).rate, 1.2);
  assert.ok(speechSettings("natural", 5).rate <= 2);
  assert.ok(!/detect/i.test(STYLE_SETTINGS.synthetic.description));
});

test("each transcript line is stamped with when its first word appeared", () => {
  const h = harness("police");
  h.player.start();
  runToEnd(h);
  const times = h.transcript.committed.map((s) => s.receivedAtMs);
  assert.equal(times.length, 4);
  assert.ok(times[0] < 500, `first line starts near 0:00 (${times[0]})`);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1]);
});


// --- Hindi pronunciation ---

test("the Hinglish call has a Devanagari version for Hindi voices, matched word for word", () => {
  const s = getScenario("hinglish-upi")!;
  assert.ok(s.spoken, "spoken version present");
  assert.equal(s.spoken!.length, s.script.length);
  s.script.forEach((line, i) => {
    assert.equal(splitWords(s.spoken![i]).length, splitWords(line).length, `line ${i + 1} word count`);
    assert.match(s.spoken![i], /[\u0900-\u097F]/, "written in Devanagari");
  });
  // Both versions say the same thing to the engine.
  assert.deepEqual(scoreText(s.spoken!.join("\n")).stages, scoreText(s.script.join("\n")).stages);
  // English scenarios need no spoken version.
  assert.equal(getScenario("fake-bank")!.spoken, undefined);
});

function hindiHarness() {
  const s = getScenario("hinglish-upi")!;
  const clock = fakeClock();
  const voice = fakeVoice();
  let transcript: TranscriptState = EMPTY_TRANSCRIPT;
  const player = createDemoPlayer(s.script, {
    voice,
    clock,
    msPerWord: 300,
    spoken: s.spoken,
    events: { onSegment: (seg) => (transcript = applySegment(transcript, seg)), onStatus: () => {} },
  });
  return { s, clock, voice, player, get transcript() { return transcript; } };
}

test("a Hindi voice is given the Devanagari line; the transcript still shows the romanised script", () => {
  const h = hindiHarness();
  h.player.start();
  assert.equal(h.voice.spoken[0], h.s.spoken![0]);
  // A boundary at the 4th Devanagari word ("अकाउंट") reveals the 4th script word ("account").
  h.voice.boundary(h.s.spoken![0].indexOf("अकाउंट"));
  assert.equal(h.transcript.partial?.text, "Sir, aapka UPI account");
  h.voice.end();
  h.clock.advance(5000);
  assert.equal(h.transcript.committed[0].text, h.s.script[0]);
});

test("pausing a Hindi line resumes in Devanagari from the next word", () => {
  const h = hindiHarness();
  h.player.start();
  h.clock.advance(1000); // a few words in
  const shown = splitWords(h.transcript.partial!.text).length;
  h.player.pause();
  h.player.resume();
  const resumed = h.voice.spoken[h.voice.spoken.length - 1];
  assert.equal(resumed, splitWords(h.s.spoken![0]).slice(shown).join(" "));
});

test("word mapping between versions is exact when matched, proportional otherwise", () => {
  assert.equal(toSpoken(3, 8, 8), 3);
  assert.equal(toScript(5, 8, 8), 5);
  assert.equal(toSpoken(4, 8, 4), 2);
  assert.equal(toScript(2, 8, 4), 4);
  assert.equal(toScript(99, 8, 8), 8);
});

test("Hindi voices are recognised by language code", () => {
  assert.equal(isHindiVoice({ name: "Lekha", lang: "hi-IN" }), true);
  assert.equal(isHindiVoice({ name: "Google हिन्दी", lang: "hi_IN" }), true);
  assert.equal(isHindiVoice({ name: "Rishi", lang: "en-IN" }), false);
  assert.equal(isHindiVoice(null), false);
});
