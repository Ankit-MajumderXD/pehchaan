// Drives one browser SpeechRecognition session. No React, so it can be tested with a fake.
// Browsers end continuous recognition after a pause; we quietly restart while the user wants to listen.

import {
  describeRecognitionError,
  isIgnorableError,
  type RecognitionCtor,
  type RecognitionLike,
} from "./recognition.ts";

export type ListenerHandlers = {
  onFinal: (text: string) => void;
  onInterim: (text: string) => void;
  /** Listening has stopped because of a problem. The message is plain English; code is the browser's error code. */
  onError: (message: string, code: string) => void;
};

export type Listener = {
  start: () => void;
  stop: () => void;
  /** Stop at once and drop any pending words (used when the page closes). */
  abort: () => void;
};

/** A restart this soon after starting counts as a failure. Three in a row and we give up. */
const QUICK_END_MS = 1500;
const MAX_QUICK_ENDS = 3;

export function createListener(
  Ctor: RecognitionCtor,
  languages: readonly string[],
  handlers: ListenerHandlers,
  now: () => number = Date.now,
): Listener {
  let current: RecognitionLike | null = null;
  let wanted = false;
  let langIndex = 0;
  let startedAt = 0;
  let quickEnds = 0;

  function fail(message: string, code = "stopped") {
    wanted = false;
    current = null;
    handlers.onError(message, code);
  }

  function begin() {
    const rec = new Ctor();
    rec.lang = languages[langIndex] ?? "en-IN";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    // Words arriving just after Stop are still delivered, so nothing said is lost.
    rec.onresult = (e) => {
      quickEnds = 0;
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        const text = result?.[0]?.transcript ?? "";
        if (result?.isFinal) handlers.onFinal(text);
        else interim += text;
      }
      handlers.onInterim(interim);
    };

    rec.onerror = (e) => {
      if (current !== rec || isIgnorableError(e.error)) return;
      if (e.error === "language-not-supported" && langIndex < languages.length - 1) {
        langIndex += 1; // onend will restart in the next language
        return;
      }
      try {
        rec.abort();
      } catch {
        // Ignore.
      }
      fail(describeRecognitionError(e.error, rec.lang), e.error);
    };

    rec.onend = () => {
      if (current !== rec) return; // stopped on purpose, or replaced
      if (!wanted) {
        current = null;
        return;
      }
      quickEnds = now() - startedAt < QUICK_END_MS ? quickEnds + 1 : 0;
      if (quickEnds >= MAX_QUICK_ENDS) {
        fail(describeRecognitionError("stopped"));
        return;
      }
      try {
        begin();
      } catch {
        fail(describeRecognitionError("stopped"));
      }
    };

    current = rec;
    startedAt = now();
    rec.start();
  }

  return {
    start() {
      if (wanted) return;
      wanted = true;
      quickEnds = 0;
      try {
        begin();
      } catch {
        fail(describeRecognitionError("stopped"));
      }
    },
    stop() {
      wanted = false;
      const rec = current;
      current = null;
      try {
        rec?.stop();
      } catch {
        // Ignore.
      }
    },
    abort() {
      wanted = false;
      const rec = current;
      current = null;
      if (!rec) return;
      rec.onresult = null;
      try {
        rec.abort();
      } catch {
        // Ignore.
      }
    },
  };
}
