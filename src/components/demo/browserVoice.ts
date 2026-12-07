// The browser's built-in speech synthesis as a demo voice. Runs on the device (some browsers use their
// maker's online voices). Nothing is recorded. Browser-only.

import type { DemoVoice } from "@/lib/demo/player";

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

export function createBrowserVoice(opts: { voiceName: string | null; lang: string; rate: number; pitch: number }): DemoVoice | null {
  if (!speechSupported()) return null;
  const synth = window.speechSynthesis;
  return {
    speak(text, h) {
      try {
        const u = new SpeechSynthesisUtterance(text);
        const voice = opts.voiceName ? synth.getVoices().find((v) => v.name === opts.voiceName) : undefined;
        if (voice) u.voice = voice;
        u.lang = voice?.lang ?? opts.lang;
        u.rate = opts.rate;
        u.pitch = opts.pitch;
        u.onboundary = (e) => {
          if (e.name === "word" || e.name === undefined) h.onBoundary?.(e.charIndex);
        };
        u.onend = () => h.onEnd();
        u.onerror = (e) => {
          // Cancelling (pause, stop, switching scenario) is expected, not a problem.
          if (e.error === "interrupted" || e.error === "canceled") return;
          h.onError(`The browser voice stopped (${e.error}). The demo continues with the transcript.`);
        };
        synth.speak(u);
        return true;
      } catch {
        return false;
      }
    },
    cancel() {
      try {
        synth.cancel();
      } catch {
        // Ignore.
      }
    },
  };
}
