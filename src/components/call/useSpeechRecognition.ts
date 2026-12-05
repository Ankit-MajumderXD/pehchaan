"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { getRecognitionCtor, recognitionLanguages } from "@/lib/call/recognition";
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

  useEffect(() => {
    handlersRef.current = handlers;
  });

  // Stop the microphone if the person leaves the page.
  useEffect(() => () => listenerRef.current?.abort(), []);

  const start = useCallback(() => {
    if (!listenerRef.current) {
      const Ctor = getRecognitionCtor(window);
      if (!Ctor) return false;
      listenerRef.current = createListener(Ctor, recognitionLanguages(navigator.language), {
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
