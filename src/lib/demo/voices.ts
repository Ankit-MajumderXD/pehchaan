// Choosing a browser voice for the demo, and the two presentation styles. Pure: tested in Node.
// Styles change only how the simulated caller sounds; Pehchaan does not detect AI voices.

import type { DemoLanguage, VoiceStyle } from "./scenarios.ts";

export type VoiceInfo = { name: string; lang: string; localService?: boolean; default?: boolean };

export const STYLE_SETTINGS: Record<VoiceStyle, { pitch: number; rateFactor: number; label: string; description: string }> = {
  natural: { pitch: 1, rateFactor: 1, label: "Natural caller", description: "Conversational voice, normal pacing." },
  synthetic: { pitch: 0.45, rateFactor: 0.9, label: "Synthetic assistant", description: "A deliberately computer-sounding voice." },
};

export const SPEEDS = [
  { value: 0.8, label: "Slower" },
  { value: 1, label: "Normal" },
  { value: 1.2, label: "Faster" },
] as const;

const norm = (lang: string) => lang.replace("_", "-").toLowerCase();

/**
 * Language preference order for a scenario. Hinglish is spoken best by a Hindi voice reading the
 * scenario's Devanagari version; an Indian English voice reading the romanised script is the fallback.
 */
export function languagePreference(language: DemoLanguage, hasSpokenHindi = true): string[] {
  if (language === "hi-IN") return ["hi-in", "hi", "en-in", "en"];
  if (language === "hinglish") return hasSpokenHindi ? ["hi-in", "hi", "en-in", "en"] : ["en-in", "hi-in", "hi", "en"];
  return ["en-in", "en-gb", "en-us", "en"];
}

/**
 * Voices suitable for the scenario, best first. fallback is true when no voice in the scenario's own
 * language is installed (the presenter is told).
 */
export function rankVoices(voices: readonly VoiceInfo[], language: DemoLanguage, hasSpokenHindi = true): { voices: VoiceInfo[]; fallback: boolean } {
  const prefs = languagePreference(language, hasSpokenHindi);
  const score = (v: VoiceInfo) => {
    const l = norm(v.lang);
    const i = prefs.findIndex((p) => l === p || (p.length === 2 && l.startsWith(p + "-")) || l === p);
    return i === -1 ? Infinity : i * 10 + (v.localService ? 0 : 1);
  };
  const ranked = voices.filter((v) => score(v) !== Infinity).sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
  const own = language === "hi-IN" || (language === "hinglish" && hasSpokenHindi) ? ["hi-in", "hi"] : language === "hinglish" ? ["en-in", "hi-in", "hi"] : ["en-in", "en-gb", "en-us", "en"];
  const fallback = !ranked.some((v) => own.some((o) => norm(v.lang) === o || norm(v.lang).startsWith(o + "-")));
  return { voices: ranked.slice(0, 12), fallback };
}

/** True for Hindi voices, which should be given the Devanagari version of a script. */
export function isHindiVoice(v: VoiceInfo | null | undefined): boolean {
  return Boolean(v && /^hi(?:[-_]|$)/i.test(v.lang));
}

/** Speech settings for a style and speed. */
export function speechSettings(style: VoiceStyle, speed: number): { rate: number; pitch: number } {
  const s = STYLE_SETTINGS[style];
  return { rate: Math.max(0.5, Math.min(2, speed * s.rateFactor)), pitch: s.pitch };
}
