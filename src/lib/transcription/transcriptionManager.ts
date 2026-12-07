// Owns the one active live transcription session. Starting a session always ends the previous one,
// so two providers can never listen at the same time.

import type { LiveTranscriptionProvider, ProviderId, TranscriptionLanguage } from "./types.ts";

export type TranscriptionManager = {
  readonly activeId: ProviderId | null;
  start(id: ProviderId, language: TranscriptionLanguage): boolean;
  stop(): void;
  /** Stop everything and release every provider. Call when the page closes. */
  dispose(): void;
};

export function createTranscriptionManager(providers: readonly LiveTranscriptionProvider[]): TranscriptionManager {
  let active: LiveTranscriptionProvider | null = null;

  return {
    get activeId() {
      return active?.id ?? null;
    },
    start(id, language) {
      const next = providers.find((p) => p.id === id);
      if (!next) return false;
      if (active && active !== next) active.abort();
      active = next;
      const ok = next.start(language);
      if (!ok) active = null;
      return ok;
    },
    stop() {
      active?.stop();
      active = null;
    },
    dispose() {
      for (const p of providers) p.abort();
      active = null;
    },
  };
}
