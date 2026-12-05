// Optional read-aloud using the browser's built-in speech synthesis.
// Every call is fire-and-forget: it never throws and never blocks the UI.

export function canSpeak(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const byLang = (lang: string) =>
    voices.find((v) => v.lang.replace("_", "-").toLowerCase() === lang);
  return byLang("en-in") ?? byLang("en-us");
}

export function speak(text: string): void {
  if (!canSpeak()) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(synth.getVoices());
    if (voice) utterance.voice = voice;
    utterance.lang = voice ? voice.lang.replace("_", "-") : "en-IN";
    utterance.rate = 0.9;
    synth.speak(utterance);
  } catch {
    // Speech is optional. Ignore any browser error.
  }
}

export function stopSpeaking(): void {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore.
  }
}
