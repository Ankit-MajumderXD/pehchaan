"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { getRecognitionCtor } from "@/lib/call/recognition";
import { createBrowserSpeechProvider } from "@/lib/transcription/browserSpeechProvider";
import { createTranscriptionManager, type TranscriptionManager } from "@/lib/transcription/transcriptionManager";
import type { TranscriptSegment, TranscriptionLanguage } from "@/lib/transcription/types";

// Live speech-to-text through the provider layer. The browser does the recognition (Chrome uses
// Google's online speech service); Pehchaan never records audio or saves the words.

type Handlers = {
  onSegment: (segment: TranscriptSegment) => void;
  onError: (message: string, code: string) => void;
};

const noopSubscribe = () => () => {};
const isSupported = () => getRecognitionCtor(window) !== null;
/** null on the server: unknown yet, so the page shows neither "supported" nor "not supported". */
const unknownOnServer = () => null;

export function useLiveTranscription(handlers: Handlers) {
  const supported = useSyncExternalStore<boolean | null>(noopSubscribe, isSupported, unknownOnServer);
  const handlersRef = useRef(handlers);
  const managerRef = useRef<TranscriptionManager | null>(null);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  const manager = useCallback(() => {
    managerRef.current ??= createTranscriptionManager([
      createBrowserSpeechProvider(
        {
          onSegment: (s) => handlersRef.current.onSegment(s),
          onStatus: () => {},
          onError: (e) => handlersRef.current.onError(e.message, e.code),
        },
        { win: window, browserLanguage: navigator.language },
      ),
    ]);
    return managerRef.current;
  }, []);

  /** Start (or continue) listening. Only one session can run: the manager ends any other first. */
  const start = useCallback((lang: TranscriptionLanguage) => manager().start("browser-speech", lang), [manager]);
  const stop = useCallback(() => managerRef.current?.stop(), []);
  /** Stop at once, drop pending words and release the recogniser. */
  const abort = useCallback(() => managerRef.current?.dispose(), []);

  // Stop the microphone if the person leaves the page.
  useEffect(() => () => managerRef.current?.dispose(), []);

  return { supported, start, stop, abort };
}
