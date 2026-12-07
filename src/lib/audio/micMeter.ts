// Measures how loud the microphone is, for the voice orb. Nothing is recorded, saved or uploaded:
// the audio goes only into a Web Audio AnalyserNode in this browser, which reports a volume number.
// Browser APIs are injected, so the lifecycle can be tested with fakes in Node.

import { rmsFromBytes } from "../orb/orbModel.ts";

export type TrackLike = { stop(): void };
export type StreamLike = { getTracks(): TrackLike[] };
export type AnalyserLike = {
  fftSize: number;
  smoothingTimeConstant: number;
  getByteTimeDomainData(array: Uint8Array): void;
  disconnect?(): void;
};
export type SourceLike = { connect(node: AnalyserLike): void; disconnect(): void };
export type AudioContextLike = {
  state: string;
  createMediaStreamSource(stream: StreamLike): SourceLike;
  createAnalyser(): AnalyserLike;
  resume?(): Promise<void>;
  close(): Promise<void>;
};

export type MicMeterEnv = {
  getUserMedia?: (constraints: { audio: boolean | Record<string, boolean> }) => Promise<StreamLike>;
  createContext?: () => AudioContextLike;
};

export type MeterFailure = "unsupported" | "denied" | "no-device" | "busy" | "error";
export type MeterStart = { ok: true } | { ok: false; reason: MeterFailure };

export type MicMeter = {
  /** Ask for the microphone and start measuring. Call only after the person taps a button. */
  start(): Promise<MeterStart>;
  /** Stop every microphone track, disconnect and close the audio context. Safe to call any time. */
  stop(): void;
  /** Current loudness as RMS (0–1). 0 when not measuring. */
  read(): number;
  readonly active: boolean;
};

const FFT_SIZE = 1024;

export function failureFromError(error: unknown): MeterFailure {
  const name = typeof error === "object" && error !== null && "name" in error ? String((error as { name: unknown }).name) : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "no-device";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "busy";
    default:
      return "error";
  }
}

export function createMicMeter(env: MicMeterEnv): MicMeter {
  let stream: StreamLike | null = null;
  let context: AudioContextLike | null = null;
  let source: SourceLike | null = null;
  let analyser: AnalyserLike | null = null;
  let buffer: Uint8Array | null = null;
  /** Bumped by stop(), so a start() that finishes after stop() releases what it got. */
  let generation = 0;

  function release() {
    stream?.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // Ignore.
      }
    });
    try {
      source?.disconnect();
    } catch {
      // Ignore.
    }
    try {
      analyser?.disconnect?.();
    } catch {
      // Ignore.
    }
    const ctx = context;
    if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
    stream = null;
    context = null;
    source = null;
    analyser = null;
    buffer = null;
  }

  return {
    async start() {
      release();
      const mine = ++generation;
      if (!env.getUserMedia || !env.createContext) return { ok: false, reason: "unsupported" };

      let got: StreamLike;
      try {
        got = await env.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch (e) {
        return { ok: false, reason: failureFromError(e) };
      }
      if (mine !== generation) {
        got.getTracks().forEach((t) => t.stop());
        return { ok: false, reason: "error" };
      }

      try {
        stream = got;
        context = env.createContext();
        source = context.createMediaStreamSource(got);
        analyser = context.createAnalyser();
        analyser.fftSize = FFT_SIZE;
        analyser.smoothingTimeConstant = 0.5;
        source.connect(analyser); // Not connected to the speakers: nothing is played back.
        buffer = new Uint8Array(FFT_SIZE);
        if (context.state === "suspended") await context.resume?.();
      } catch {
        release();
        return { ok: false, reason: "error" };
      }
      if (mine !== generation) {
        release();
        return { ok: false, reason: "error" };
      }
      return { ok: true };
    },

    stop() {
      generation++;
      release();
    },

    read() {
      if (!analyser || !buffer) return 0;
      try {
        analyser.getByteTimeDomainData(buffer);
      } catch {
        return 0;
      }
      return rmsFromBytes(buffer);
    },

    get active() {
      return analyser !== null;
    },
  };
}

/** The real browser APIs, or an empty env when they are missing (old browser, or not https). */
export function browserMicEnv(win: unknown): MicMeterEnv {
  if (typeof win !== "object" || win === null) return {};
  const w = win as {
    navigator?: { mediaDevices?: { getUserMedia?: (c: unknown) => Promise<StreamLike> } };
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const devices = w.navigator?.mediaDevices;
  const Ctx = w.AudioContext ?? w.webkitAudioContext;
  if (!devices || typeof devices.getUserMedia !== "function" || typeof Ctx !== "function") return {};
  return {
    getUserMedia: (c) => devices.getUserMedia!.call(devices, c),
    createContext: () => new Ctx(),
  };
}

export function describeMeterFailure(reason: MeterFailure): string {
  switch (reason) {
    case "denied":
      return "Microphone permission was blocked. Allow the microphone in your browser settings, or paste a message instead.";
    case "no-device":
      return "No microphone was found. You can still paste a message to check it.";
    case "busy":
      return "Another app is using the microphone. Close it and try again, or paste a message instead.";
    case "unsupported":
      return "This browser cannot show the sound level.";
    default:
      return "The sound level could not be shown.";
  }
}
