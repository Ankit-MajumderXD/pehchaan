// Provider-independent transcription types. Nothing here is saved or uploaded by Pehchaan.

/** browser-speech: the browser's Web Speech API (may use the browser maker's online service).
 *  whisper-local: whisper.cpp compiled to WebAssembly, running in this browser after a model download.
 *  demo-simulated: words from a Live Demo Lab script (not speech recognition). */
export type ProviderId = "browser-speech" | "whisper-local" | "demo-simulated";

export type TranscriptionLanguage = "en-IN" | "hi-IN";

export type SegmentState = "partial" | "committed";

export type TranscriptSegment = {
  /** Stable for the life of a segment: a partial and the final text it becomes share one id. */
  id: string;
  text: string;
  state: SegmentState;
  /** Position in the audio, in ms. Only set when the provider reports it (Whisper does; browser speech does not). */
  startMs?: number;
  endMs?: number;
  /** When Pehchaan received this text, in ms since the session started. Measured here, never guessed. */
  receivedAtMs: number;
  /** Language the provider reported or was asked for. */
  language?: string;
  provider: ProviderId;
};

export type ProviderStatus = "idle" | "starting" | "running" | "error" | "unsupported";

export type TranscriptionError = {
  /** Provider error code, for example "not-allowed" or "audio-capture". */
  code: string;
  /** Plain-English message for the person. */
  message: string;
};

export type ProviderEvents = {
  onSegment: (segment: TranscriptSegment) => void;
  onStatus: (status: ProviderStatus) => void;
  onError: (error: TranscriptionError) => void;
};

/** A live provider (microphone in, segments out). */
export interface LiveTranscriptionProvider {
  readonly id: ProviderId;
  isSupported(): boolean;
  /** Start in the given language. Returns false if this browser cannot do it. */
  start(language: TranscriptionLanguage): boolean;
  /** Stop listening; words already spoken may still arrive. */
  stop(): void;
  /** Stop at once and drop pending words. Also releases all resources. */
  abort(): void;
}
