"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { getRecognitionCtor, recognitionLanguages, type SpeechLanguage } from "@/lib/call/recognition";
import { createListener, type Listener, type ListenerHandlers } from "@/lib/call/listener";

// Speech is turned into text by the browser. Pehchaan never records audio or saves the words.

const noopSubscribe = () => () => {};
const isSupported = () => getRecognitionCtor(window) !== null;
/** null on the server: we do not know yet, so the page shows neither "supported" nor "not supported". */
const unknownOnServer = () => null;

export function useSpeechRecognition(handlers: ListenerHandlers) {
  const supported = useSyncExternalStore<boolean | null>(noopSubscribe, isSupported, unknownOnServer);
  const handlersRef = useRef(handlers);
  const listenerRef = useRef<Listener | null>(null);
  const listenerLangRef = useRef<SpeechLanguage | null>(null);

  useEffect(() => {
    handlersRef.current = handlers;
  });

  // Stop the microphone if the person leaves the page.
  useEffect(() => () => listenerRef.current?.abort(), []);

  /** Starts listening in the chosen language. The language is set on the recognition object before it starts. */
  const start = useCallback((lang: SpeechLanguage = "en-IN") => {
    if (listenerRef.current && listenerLangRef.current !== lang) {
      listenerRef.current.abort();
      listenerRef.current = null;
    }
    if (!listenerRef.current) {
      const Ctor = getRecognitionCtor(window);
      if (!Ctor) return false;
      listenerLangRef.current = lang;
      listenerRef.current = createListener(Ctor, recognitionLanguages(navigator.language, lang), {
        onFinal: (t) => handlersRef.current.onFinal(t),
        onInterim: (t) => handlersRef.current.onInterim(t),
        onError: (m) => handlersRef.current.onError(m),
      });
    }
    listenerRef.current.start();
    return true;
  }, []);

  const stop = useCallback(() => listenerRef.current?.stop(), []);
  const abort = useCallback(() => listenerRef.current?.abort(), []);

  return { supported, start, stop, abort };
}
