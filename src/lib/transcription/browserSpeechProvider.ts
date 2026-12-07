// Live transcription with the browser's Web Speech API, built on the existing listener
// (restarts, language fallback, plain-English errors). Some browsers, such as Chrome, send the
// audio to the browser maker's online speech service: this is not guaranteed to run offline.

import { createListener, type Listener } from "../call/listener.ts";
import { getRecognitionCtor, recognitionLanguages, type RecognitionCtor } from "../call/recognition.ts";
import type { LiveTranscriptionProvider, ProviderEvents, TranscriptionLanguage } from "./types.ts";

export type BrowserSpeechOptions = {
  /** The window (or a fake in tests) that may hold SpeechRecognition. */
  win: unknown;
  browserLanguage?: string;
  now?: () => number;
};

export function createBrowserSpeechProvider(events: ProviderEvents, options: BrowserSpeechOptions): LiveTranscriptionProvider {
  const now = options.now ?? Date.now;
  let listener: Listener | null = null;
  let listenerLang: TranscriptionLanguage | null = null;
  let startedAt = 0;
  let counter = 0;
  let partialId: string | null = null;
  let language: string = "en-IN";

  const nextId = () => `bs-${++counter}`;
  const elapsed = () => Math.max(0, now() - startedAt);

  function build(Ctor: RecognitionCtor, lang: TranscriptionLanguage): Listener {
    return createListener(Ctor, recognitionLanguages(options.browserLanguage, lang), {
      onInterim: (text) => {
        if (!text.trim()) {
          if (partialId) events.onSegment({ id: partialId, text: "", state: "partial", receivedAtMs: elapsed(), language, provider: "browser-speech" });
          return;
        }
        partialId ??= nextId();
        events.onSegment({ id: partialId, text, state: "partial", receivedAtMs: elapsed(), language, provider: "browser-speech" });
      },
      onFinal: (text) => {
        // The final keeps the partial's id, so the same words are updated, not repeated.
        const id = partialId ?? nextId();
        partialId = null;
        events.onSegment({ id, text, state: "committed", receivedAtMs: elapsed(), language, provider: "browser-speech" });
      },
      onError: (message, code) => {
        partialId = null;
        events.onStatus("error");
        events.onError({ code, message });
      },
    });
  }

  return {
    id: "browser-speech",
    isSupported: () => getRecognitionCtor(options.win) !== null,
    start(lang) {
      const Ctor = getRecognitionCtor(options.win);
      if (!Ctor) {
        events.onStatus("unsupported");
        return false;
      }
      if (listener && listenerLang !== lang) {
        listener.abort();
        listener = null;
      }
      if (!listener) {
        listener = build(Ctor, lang);
        listenerLang = lang;
      }
      language = lang;
      // Times are measured from the first start of the session, so "continue listening" keeps counting.
      if (startedAt === 0) startedAt = now();
      partialId = null;
      events.onStatus("running");
      listener.start();
      return true;
    },
    stop() {
      listener?.stop();
      events.onStatus("idle");
    },
    abort() {
      listener?.abort();
      listener = null;
      listenerLang = null;
      partialId = null;
      startedAt = 0;
      events.onStatus("idle");
    },
  };
}
