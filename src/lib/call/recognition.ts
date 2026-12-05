// Minimal types and helpers for the browser Web Speech API (SpeechRecognition).
// The API is not in TypeScript's DOM types and not available in every browser.

export type RecognitionResultEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0?: { transcript: string } }>;
};

export type RecognitionErrorEvent = { error: string };

export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type RecognitionCtor = new () => RecognitionLike;

/** Languages the person can choose for listening. */
export type SpeechLanguage = "en-IN" | "hi-IN";

export const SPEECH_LANGUAGES: readonly { id: SpeechLanguage; label: string }[] = [
  { id: "en-IN", label: "English (India)" },
  { id: "hi-IN", label: "Hindi (India)" },
];

export function isSpeechLanguage(value: string): value is SpeechLanguage {
  return SPEECH_LANGUAGES.some((l) => l.id === value);
}

/**
 * Languages to try, in order.
 * English: Indian English first; then the browser's own English; then US English.
 * Hindi: Hindi (India) only, so the person is told if this browser cannot listen in Hindi
 * instead of silently switching to English.
 */
export function recognitionLanguages(browserLang?: string, choice: SpeechLanguage = "en-IN"): string[] {
  if (choice === "hi-IN") return ["hi-IN"];
  const langs = ["en-IN"];
  if (browserLang && /^en/i.test(browserLang) && !langs.includes(browserLang)) langs.push(browserLang);
  if (!langs.includes("en-US")) langs.push("en-US");
  return langs;
}

/** Returns the SpeechRecognition constructor, or null if this browser has none. */
export function getRecognitionCtor(win: unknown): RecognitionCtor | null {
  if (typeof win !== "object" || win === null) return null;
  const w = win as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return typeof ctor === "function" ? (ctor as RecognitionCtor) : null;
}

/** Errors that are normal during a call and should not stop listening. */
export function isIgnorableError(code: string): boolean {
  return code === "no-speech" || code === "aborted";
}

export function describeRecognitionError(code: string, lang = "en-IN"): string {
  const hindi = /^hi/i.test(lang);
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was blocked. Allow the microphone in your browser settings, or try the demo or paste a message.";
    case "audio-capture":
      return "No microphone was found. Try the demo or paste a message instead.";
    case "network":
      return "Listening stopped because the internet connection dropped. Try again, or paste a message.";
    case "language-not-supported":
      return hindi
        ? "This browser cannot listen in Hindi. Switch to English (India), try the demo or paste a message instead."
        : "This browser cannot listen in English. Try the demo or paste a message instead.";
    default:
      return "Listening stopped. Tap Start listening to try again.";
  }
}
