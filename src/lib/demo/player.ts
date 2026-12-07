// Plays a demo script: speaks it with a voice (or silently, on a timer) and reveals the transcript word by
// word, as partial then committed segments, like a live speech-to-text provider would. This is a
// SIMULATION: the words come from the script, not from speech recognition.
//
// Words are revealed on a timer paced to the speaking rate, and moved forward by the voice's word-boundary
// events when the browser provides them, so text and speech stay close. A sentence is committed when the
// voice finishes it. Pausing cancels the voice and resumes from the next unspoken word (browser pause()
// is unreliable on some phones). Browser APIs and the clock are injected, so all of this is testable.

import type { TranscriptSegment } from "../transcription/types.ts";

export type DemoStatus = "idle" | "playing" | "paused" | "completed" | "stopped" | "auto-stopped";

export type VoiceHandlers = {
  /** charIndex within the spoken text, at a word boundary (not every browser sends these). */
  onBoundary?: (charIndex: number) => void;
  onEnd: () => void;
  onError: (message: string) => void;
};

export interface DemoVoice {
  /** Start speaking. Returns false if it cannot. */
  speak(text: string, handlers: VoiceHandlers): boolean;
  cancel(): void;
}

export type Clock = {
  now(): number;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
};

export type PlayerEvents = {
  onSegment: (segment: TranscriptSegment) => void;
  onStatus: (status: DemoStatus) => void;
  /** A word was revealed (drives the orb's playback envelope). */
  onWord?: () => void;
  /** The voice failed; the demo carries on with the transcript only. */
  onVoiceProblem?: (message: string) => void;
};

export type PlayerOptions = {
  voice: DemoVoice | null;
  clock: Clock;
  events: PlayerEvents;
  /** Milliseconds per word at the chosen speed (about 60000 / words-per-minute). */
  msPerWord: number;
  /** Pause between sentences. */
  sentenceGapMs?: number;
  /** Checked after every revealed word: return true to stop at once (demo-only auto-stop). */
  shouldStop?: () => boolean;
  idPrefix?: string;
  /**
   * Optional text for the voice to speak instead of the script (for example Devanagari for a Hindi voice).
   * One entry per script sentence; ideally the same number of words, so word timing maps one to one.
   */
  spoken?: readonly string[];
};

export type DemoPlayer = {
  start(): void;
  pause(): void;
  resume(): void;
  stop(): void;
  readonly status: DemoStatus;
  readonly progress: { spokenWords: number; totalWords: number };
};

export function splitWords(sentence: string): string[] {
  return sentence.split(/\s+/).filter(Boolean);
}

/** Map a character index in "words joined by single spaces" to the number of words fully started. */
export function wordsAt(words: readonly string[], charIndex: number): number {
  let at = 0;
  for (let i = 0; i < words.length; i++) {
    if (charIndex < at + words[i].length) return i + 1;
    at += words[i].length + 1;
  }
  return words.length;
}

/** Words per minute for a speech rate (1 = normal). */
export function msPerWordFor(rate: number, baseWpm = 160): number {
  return Math.round(60000 / (baseWpm * Math.max(0.5, Math.min(2, rate))));
}

/** Word index in the script -> word index in the spoken version (equal when they are matched word for word). */
export function toSpoken(scriptIndex: number, scriptWords: number, spokenWords: number): number {
  if (scriptWords === spokenWords || scriptWords === 0) return Math.min(scriptIndex, spokenWords);
  return Math.min(spokenWords, Math.round((scriptIndex * spokenWords) / scriptWords));
}

/** Spoken word count -> script word count (proportional when the versions differ in length). */
export function toScript(spokenIndex: number, scriptWords: number, spokenWords: number): number {
  if (scriptWords === spokenWords || spokenWords === 0) return Math.min(spokenIndex, scriptWords);
  return Math.min(scriptWords, Math.round((spokenIndex * scriptWords) / spokenWords));
}

/** Only one demo can play at a time, across every player on the page. */
let active: DemoPlayer | null = null;

export function createDemoPlayer(script: readonly string[], opts: PlayerOptions): DemoPlayer {
  const { clock, events } = opts;
  const gap = opts.sentenceGapMs ?? 450;
  const prefix = opts.idPrefix ?? "demo";
  const sentences = script.map(splitWords);
  const spokenSentences = script.map((line, i) => splitWords(opts.spoken?.[i] ?? line));
  const totalWords = sentences.reduce((n, w) => n + w.length, 0);

  let status: DemoStatus = "idle";
  let sentence = 0;
  let revealed = 0; // words revealed in the current sentence
  let spokenBefore = 0; // words in finished sentences
  let startedAt = 0;
  let sentenceAt = 0; // when the current sentence's first word appeared (its timestamp)
  let gen = 0; // bumped on pause/stop: callbacks from older speech or timers are ignored
  const timers = new Set<number>();
  let voice = opts.voice;

  const setStatus = (s: DemoStatus) => {
    status = s;
    events.onStatus(s);
  };
  const later = (fn: () => void, ms: number) => {
    const id = clock.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  const clearTimers = () => {
    timers.forEach((id) => clock.clearTimeout(id));
    timers.clear();
  };
  const emit = (state: "partial" | "committed") => {
    const words = sentences[sentence];
    events.onSegment({
      id: `${prefix}-${sentence + 1}`,
      text: words.slice(0, revealed).join(" "),
      state,
      receivedAtMs: Math.max(0, sentenceAt - startedAt),
      provider: "demo-simulated",
    });
  };
  const halt = () => {
    gen++;
    clearTimers();
    try {
      voice?.cancel();
    } catch {
      // Ignore.
    }
  };

  function reveal(upTo: number, myGen: number): boolean {
    if (myGen !== gen || status !== "playing") return false;
    const words = sentences[sentence];
    const next = Math.min(words.length, Math.max(revealed, upTo));
    if (next === revealed) return true;
    if (revealed === 0) sentenceAt = clock.now();
    revealed = next;
    emit("partial");
    events.onWord?.();
    if (opts.shouldStop?.()) {
      halt();
      emit("committed");
      spokenBefore += revealed;
      setStatus("auto-stopped");
      if (active === player) active = null;
      return false;
    }
    return true;
  }

  function finishSentence(myGen: number) {
    if (myGen !== gen || status !== "playing") return;
    if (!reveal(sentences[sentence].length, myGen)) return;
    emit("committed");
    spokenBefore += sentences[sentence].length;
    sentence++;
    revealed = 0;
    if (sentence >= sentences.length) {
      gen++;
      setStatus("completed");
      if (active === player) active = null;
      return;
    }
    later(() => playSentence(myGen), gap);
  }

  function playSentence(myGen: number) {
    if (myGen !== gen || status !== "playing") return;
    const words = sentences[sentence];
    const from = revealed;
    let voiceDone = !voice;
    let timerDone = false;

    const maybeFinish = () => {
      if (voiceDone && timerDone) finishSentence(myGen);
    };

    if (voice) {
      // What the voice says: the script, or its spoken version (e.g. Devanagari), from the same word on.
      const spokenWords = spokenSentences[sentence];
      const spokenFrom = toSpoken(from, words.length, spokenWords.length);
      const text = spokenWords.slice(spokenFrom).join(" ");
      const ok = voice.speak(text, {
        onBoundary: (charIndex) => {
          if (myGen !== gen) return;
          const spokenAt = spokenFrom + wordsAt(spokenWords.slice(spokenFrom), charIndex);
          reveal(toScript(spokenAt, words.length, spokenWords.length), myGen);
        },
        onEnd: () => {
          if (myGen !== gen) return;
          voiceDone = true;
          timerDone = true; // the voice is the truth: show the rest of the sentence now
          maybeFinish();
        },
        onError: (message) => {
          if (myGen !== gen) return;
          events.onVoiceProblem?.(message);
          voice = null; // carry on silently for the rest of the demo
          voiceDone = true;
          maybeFinish();
        },
      });
      if (!ok) {
        events.onVoiceProblem?.("The browser could not speak this line.");
        voice = null;
        voiceDone = true;
      }
    }

    // Timer reveal, paced to the speaking rate.
    const step = () => {
      if (myGen !== gen || status !== "playing") return;
      if (revealed >= words.length) {
        timerDone = true;
        if (!voiceDone) {
          // Safety net: if the voice never reports the end, move on anyway.
          later(() => {
            if (myGen !== gen || voiceDone) return;
            try {
              voice?.cancel();
            } catch {
              // Ignore.
            }
            voiceDone = true;
            maybeFinish();
          }, Math.max(1500, opts.msPerWord * 4));
        }
        maybeFinish();
        return;
      }
      if (!reveal(revealed + 1, myGen)) return;
      later(step, opts.msPerWord);
    };
    later(step, from === 0 ? Math.min(250, opts.msPerWord) : 0);
  }

  const player: DemoPlayer = {
    start() {
      if (active && active !== player) active.stop();
      halt();
      active = player;
      sentence = 0;
      revealed = 0;
      spokenBefore = 0;
      voice = opts.voice;
      startedAt = clock.now();
      setStatus("playing");
      playSentence(gen);
    },
    pause() {
      if (status !== "playing") return;
      halt();
      if (revealed > 0) emit("partial");
      setStatus("paused");
    },
    resume() {
      if (status !== "paused") return;
      if (active && active !== player) active.stop();
      active = player;
      setStatus("playing");
      playSentence(gen);
    },
    stop() {
      if (status !== "playing" && status !== "paused") return;
      halt();
      if (revealed > 0) emit("committed");
      spokenBefore += revealed;
      setStatus("stopped");
      if (active === player) active = null;
    },
    get status() {
      return status;
    },
    get progress() {
      const inProgress = status === "playing" || status === "paused";
      return { spokenWords: Math.min(totalWords, spokenBefore + (inProgress ? revealed : 0)), totalWords };
    },
  };
  return player;
}
