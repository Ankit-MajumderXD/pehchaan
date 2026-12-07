// Browser loader for local Whisper (Transcribe.js + whisper.cpp WebAssembly). The wasm build is served
// from /vendor/shout and imported at run time (not bundled), because it starts its own worker threads
// from its own URL. Requires cross-origin isolation (see next.config.ts) for SharedArrayBuffer.
// Browser-only: import this from client components.

import type { WhisperCallbacks, WhisperEngine } from "@/lib/transcription/whisperProvider";

/** Why local Whisper cannot run here, or null if it can. */
export function whisperUnavailableReason(): string | null {
  if (typeof window === "undefined") return "Not available.";
  if (!window.crossOriginIsolated || typeof SharedArrayBuffer === "undefined") {
    return "This browser cannot run the on-device speech model here (it needs a secure, isolated page). Try an up-to-date Chrome, Edge or Firefox.";
  }
  if (typeof WebAssembly === "undefined") return "This browser cannot run WebAssembly.";
  if (typeof AudioContext === "undefined" && typeof (window as { webkitAudioContext?: unknown }).webkitAudioContext === "undefined") {
    return "This browser cannot decode audio.";
  }
  return null;
}

/** WebAssembly SIMD support (the default whisper build uses it). */
function hasSimd(): boolean {
  try {
    // Minimal module using a v128 instruction.
    return WebAssembly.validate(
      new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]),
    );
  } catch {
    return false;
  }
}

/** Dynamic import that the bundler leaves alone, so the file is loaded from its real URL. */
const importAtRuntime = (url: string): Promise<{ default: (arg?: object) => Promise<unknown> }> =>
  import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);

export async function createBrowserWhisperEngine(model: File, callbacks: WhisperCallbacks): Promise<WhisperEngine> {
  const reason = whisperUnavailableReason();
  if (reason) throw new Error(reason);
  const shoutUrl = hasSimd() ? "/vendor/shout/shout.wasm.js" : "/vendor/shout/shout.wasm_no-simd.js";
  const [{ FileTranscriber }, shout] = await Promise.all([import("@transcribe/transcriber"), importAtRuntime(shoutUrl)]);

  const transcriber = new FileTranscriber({
    createModule: shout.default as (arg?: object) => Promise<unknown>,
    model,
    // Keep whisper.cpp's internal output out of the console.
    print: () => {},
    printErr: () => {},
    onProgress: (p: number) => callbacks.onProgress?.(p),
    onSegment: (s: { result?: { language?: string }; segment: { text: string; offsets?: { from: number; to: number } } }) =>
      callbacks.onSegment?.(s.segment, s.result?.language),
  });
  await transcriber.init();

  return {
    transcribe: (file, { lang }) => transcriber.transcribe(file, { lang, suppress_non_speech: true }),
    cancel: () => transcriber.cancel(),
    destroy: () => transcriber.destroy(),
  };
}
