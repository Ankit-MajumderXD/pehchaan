// Local Whisper transcription of uploaded audio and video files (whisper.cpp in WebAssembly, via
// Transcribe.js). Audio never leaves the browser. Inference runs on the library's own worker threads.
// Live microphone streaming with Whisper is NOT offered: the library marks its stream mode as
// experimental and too slow for real time.
// The browser-only engine is injected, so this lifecycle can be tested in Node.

import type { TranscriptionLanguage, TranscriptSegment } from "./types.ts";

export type WhisperModel = { id: string; label: string; url: string; bytes: number; note: string };

/** Sizes measured from the download server (content-length). Multilingual models: English and Hindi. */
export const WHISPER_MODELS: readonly WhisperModel[] = [
  {
    id: "tiny-q5_1",
    label: "Small and quick",
    url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny-q5_1.bin",
    bytes: 32_152_673,
    note: "Fastest. Best for English; Hindi is often transcribed wrongly.",
  },
  {
    id: "base-q5_1",
    label: "Larger, more accurate",
    url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin",
    bytes: 59_707_625,
    note: "Slower, more accurate. Hindi may come out in Urdu script, which Pehchaan cannot check yet.",
  },
];

/** Shape of one Transcribe.js segment (offsets are in ms). */
export type WhisperRawSegment = { text: string; offsets?: { from: number; to: number } };
export type WhisperRawResult = { result?: { language?: string }; transcription?: WhisperRawSegment[] };

export type WhisperEngine = {
  transcribe(file: File, options: { lang: string }): Promise<WhisperRawResult>;
  cancel(): Promise<void>;
  destroy(): void;
};

export type WhisperCallbacks = {
  onProgress?: (percent: number) => void;
  onSegment?: (raw: WhisperRawSegment, language: string | undefined) => void;
};

export type WhisperDeps = {
  /** Create and initialise an engine with the model bytes. */
  createEngine: (model: File, callbacks: WhisperCallbacks) => Promise<WhisperEngine>;
};

export function whisperLang(lang: TranscriptionLanguage | "auto"): string {
  if (lang === "hi-IN") return "hi";
  if (lang === "en-IN") return "en";
  return "auto";
}

/** Convert Whisper's output into transcript segments. Timestamps come only from Whisper's offsets. */
export function whisperToSegments(result: WhisperRawResult, idPrefix = "w"): TranscriptSegment[] {
  const language = result.result?.language;
  return (result.transcription ?? [])
    .map((s, i) => toSegment(s, `${idPrefix}-${i + 1}`, language))
    .filter((s) => s.text.length > 0 && !isNoiseMarker(s.text));
}

export function toSegment(raw: WhisperRawSegment, id: string, language?: string): TranscriptSegment {
  const seg: TranscriptSegment = {
    id,
    text: raw.text.trim(),
    state: "committed",
    receivedAtMs: raw.offsets?.from ?? 0,
    provider: "whisper-local",
  };
  if (raw.offsets) {
    seg.startMs = raw.offsets.from;
    seg.endMs = raw.offsets.to;
  }
  if (language) seg.language = language;
  return seg;
}

/**
 * Whisper often writes Hindi speech in Urdu (Perso-Arabic) script. Pehchaan's patterns read Latin and
 * Devanagari only, so such text cannot be checked and the person must be told.
 */
export function hasUncheckableScript(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F]/.test(text);
}

/** Whisper writes markers like "[Music]" or "(silence)" for non-speech. */
export function isNoiseMarker(text: string): boolean {
  return /^\s*[[(][^\])]{1,30}[\])]\s*$/.test(text);
}

export type WhisperStatus = "not-loaded" | "loading" | "ready" | "transcribing" | "error";

export type WhisperFileProvider = {
  readonly status: WhisperStatus;
  load(model: File): Promise<void>;
  transcribeFile(
    file: File,
    lang: TranscriptionLanguage | "auto",
    onSegment: (s: TranscriptSegment) => void,
    onProgress?: (percent: number) => void,
  ): Promise<TranscriptSegment[]>;
  cancel(): Promise<void>;
  dispose(): void;
};

export function createWhisperFileProvider(deps: WhisperDeps): WhisperFileProvider {
  let engine: WhisperEngine | null = null;
  let status: WhisperStatus = "not-loaded";
  let segmentSink: ((raw: WhisperRawSegment, lang?: string) => void) | null = null;
  let progressSink: ((p: number) => void) | null = null;
  let cancelled = false;

  return {
    get status() {
      return status;
    },
    async load(model) {
      if (engine) return;
      status = "loading";
      try {
        engine = await deps.createEngine(model, {
          onProgress: (p) => progressSink?.(p),
          onSegment: (raw, lang) => segmentSink?.(raw, lang),
        });
        status = "ready";
      } catch (e) {
        status = "error";
        throw e;
      }
    },
    async transcribeFile(file, lang, onSegment, onProgress) {
      if (!engine || status !== "ready") throw new Error("The speech model is not loaded yet.");
      status = "transcribing";
      cancelled = false;
      let n = 0;
      segmentSink = (raw, language) => {
        const seg = toSegment(raw, `w-${++n}`, language);
        if (seg.text && !isNoiseMarker(seg.text)) onSegment(seg);
      };
      progressSink = onProgress ?? null;
      try {
        const result = await engine.transcribe(file, { lang: whisperLang(lang) });
        return cancelled ? [] : whisperToSegments(result);
      } finally {
        segmentSink = null;
        progressSink = null;
        if (engine) status = "ready";
      }
    },
    async cancel() {
      if (!engine || status !== "transcribing") return;
      cancelled = true;
      await engine.cancel();
    },
    dispose() {
      try {
        engine?.destroy();
      } catch {
        // Ignore.
      }
      engine = null;
      segmentSink = null;
      progressSink = null;
      status = "not-loaded";
    },
  };
}
