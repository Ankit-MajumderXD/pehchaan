// The voice orb on the Live Call Coach: which state it is in, what it says, and how it moves.
// Pure functions only (no DOM), so the state machine can be tested with Node's test runner.
// The orb is a visual aid. It never decides risk: concern comes only from score.ts.

import type { RiskLevel } from "../../types/analysis.ts";

/** What the orb is doing. */
export type OrbActivity = "idle" | "listening" | "speaking" | "silence" | "processing" | "unavailable";
/** Colour mood, from the rules engine's risk level. */
export type OrbTone = "calm" | "warning" | "critical";

export type OrbState = {
  activity: OrbActivity;
  tone: OrbTone;
  title: string;
  detail: string;
};

export type OrbInput = {
  /** Browser speech recognition: null while unknown (server render). */
  supported: boolean | null;
  /** The microphone was refused or is missing. */
  blocked: boolean;
  /** Speech recognition is running on the microphone. */
  listening: boolean;
  /** A simulated call is playing (no microphone). */
  simulating: boolean;
  /** The sound meter is measuring real microphone input. */
  meterActive: boolean;
  /** Real microphone input is currently above the voice threshold. */
  voice: boolean;
  /** The short "checking" moment after listening stops. */
  processing: boolean;
  /** Risk level of the words so far, or null when there are no words yet. */
  risk: RiskLevel | null;
};

export const ORB_COPY = {
  idle: { title: "Ready when you are.", detail: "Stay calm. I'll help you recognise suspicious conversation patterns." },
  listening: { title: "I'm listening.", detail: "Speak naturally. I'm here with you." },
  speaking: { title: "I'm listening.", detail: "I can hear the conversation." },
  silence: { title: "I'm listening.", detail: "Waiting for someone to speak." },
  simulated: { title: "Simulated call.", detail: "Made-up caller. No microphone is used." },
  processing: { title: "Checking the conversation...", detail: "This takes a moment." },
  reviewed: { title: "Here is what I noticed.", detail: "Read the advice below before you act." },
  unavailable: {
    title: "Microphone unavailable.",
    detail: "I can't hear the call. You can still paste a message to check it.",
  },
  unsupported: {
    title: "Listening isn't available here.",
    detail: "This browser can't turn speech into text. You can still paste a message to check it.",
  },
  warning: "Something deserves a closer look. Read the advice below.",
  critical: "Pause. Read the advice below before you do anything.",
} as const;

export function toneFor(risk: RiskLevel | null): OrbTone {
  if (risk === "CRITICAL") return "critical";
  if (risk === "MEDIUM" || risk === "HIGH") return "warning";
  return "calm";
}

/** The orb's state machine. Priority: unavailable, processing, live activity, then rest. */
export function deriveOrbState(input: OrbInput): OrbState {
  const tone = toneFor(input.risk);
  const live = input.listening || input.simulating;

  if (!live && (input.blocked || input.supported === false)) {
    const copy = input.blocked ? ORB_COPY.unavailable : ORB_COPY.unsupported;
    return { activity: "unavailable", tone: "calm", ...copy };
  }
  if (input.processing) return { activity: "processing", tone, ...ORB_COPY.processing };

  if (input.simulating) {
    return { activity: "listening", tone, title: ORB_COPY.simulated.title, detail: concernDetail(tone) ?? ORB_COPY.simulated.detail };
  }
  if (input.listening) {
    // Without a working sound meter we cannot tell speech from silence, so we never claim either.
    const activity: OrbActivity = !input.meterActive ? "listening" : input.voice ? "speaking" : "silence";
    const copy = activity === "speaking" ? ORB_COPY.speaking : activity === "silence" ? ORB_COPY.silence : ORB_COPY.listening;
    return { activity, tone, title: copy.title, detail: concernDetail(tone) ?? copy.detail };
  }
  if (input.risk !== null) {
    return { activity: "idle", tone, title: ORB_COPY.reviewed.title, detail: concernDetail(tone) ?? ORB_COPY.reviewed.detail };
  }
  return { activity: "idle", tone: "calm", ...ORB_COPY.idle };
}

function concernDetail(tone: OrbTone): string | null {
  if (tone === "critical") return ORB_COPY.critical;
  if (tone === "warning") return ORB_COPY.warning;
  return null;
}

// ---------------------------------------------------------------- sound level

/** Root-mean-square of 8-bit time-domain samples (128 = silence), from 0 to 1. */
export function rmsFromBytes(samples: ArrayLike<number>): number {
  const n = samples.length;
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = (samples[i] - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / n));
}

/** Map RMS to a 0–1 visual level on a decibel scale: about -55 dB is silent, -12 dB is loud. */
export function rmsToLevel(rms: number, floorDb = -55, ceilDb = -12): number {
  if (!(rms > 0)) return 0;
  const db = 20 * Math.log10(rms);
  return clamp01((db - floorDb) / (ceilDb - floorDb));
}

/**
 * Smooth a level so the orb does not jitter: rises quickly, falls slowly.
 * dtMs keeps the feel the same at any frame rate.
 */
export function smoothLevel(previous: number, target: number, dtMs: number, attackMs = 70, releaseMs = 380): number {
  const tau = target > previous ? attackMs : releaseMs;
  const k = 1 - Math.exp(-Math.max(0, dtMs) / tau);
  return clamp01(previous + (target - previous) * k);
}

export type VoiceState = { voice: boolean; lastLoudAt: number };

/** Voice is "on" above onLevel, and turns "off" only after holdMs below offLevel (hysteresis). */
export function nextVoiceState(prev: VoiceState, level: number, now: number, onLevel = 0.32, offLevel = 0.18, holdMs = 1200): VoiceState {
  if (level >= onLevel) return { voice: true, lastLoudAt: now };
  if (level >= offLevel && prev.voice) return { voice: true, lastLoudAt: now };
  if (prev.voice && now - prev.lastLoudAt < holdMs) return prev;
  return { voice: false, lastLoudAt: prev.lastLoudAt };
}

// ------------------------------------------------------------- motion params

export type OrbParams = {
  /** Height of the calm contour-line waves, as a share of the orb radius. */
  amplitude: number;
  /** Flow speed multiplier. */
  speed: number;
  /** How strongly the central contour lines follow the voice. */
  ribbon: number;
  /** 0 = lines spread across the orb, 1 = drawn in towards the centre (processing). */
  converge: number;
  /** Gentle breathing of the orb's size. */
  breathe: number;
  /** 0 = full colour, 1 = muted (microphone unavailable). */
  mute: number;
};

const BASE: Record<OrbActivity, OrbParams> = {
  idle: { amplitude: 0.05, speed: 0.32, ribbon: 0.025, converge: 0, breathe: 0.012, mute: 0 },
  listening: { amplitude: 0.085, speed: 0.62, ribbon: 0.07, converge: 0, breathe: 0.02, mute: 0 },
  speaking: { amplitude: 0.1, speed: 0.75, ribbon: 0.1, converge: 0, breathe: 0.022, mute: 0 },
  silence: { amplitude: 0.06, speed: 0.42, ribbon: 0.045, converge: 0, breathe: 0.016, mute: 0 },
  processing: { amplitude: 0.05, speed: 0.95, ribbon: 0.05, converge: 1, breathe: 0.01, mute: 0 },
  unavailable: { amplitude: 0.025, speed: 0.14, ribbon: 0, converge: 0, breathe: 0, mute: 1 },
};

/**
 * Target motion for a state. Only real microphone level makes the waves grow:
 * level is ignored unless the orb is speaking or in silence (both need a working meter).
 */
export function targetParams(activity: OrbActivity, level: number): OrbParams {
  const base = BASE[activity];
  const reactive = activity === "speaking" || activity === "silence";
  const l = reactive ? clamp01(level) : 0;
  return {
    ...base,
    amplitude: base.amplitude + l * 0.2,
    speed: base.speed + l * 0.55,
    ribbon: base.ribbon + l * 0.32,
    breathe: base.breathe + l * 0.03,
  };
}

/** Ease current params towards the target, so state changes flow rather than jump. */
export function stepParams(current: OrbParams, target: OrbParams, dtMs: number, tauMs = 450): OrbParams {
  const k = 1 - Math.exp(-Math.max(0, dtMs) / tauMs);
  const out = { ...current };
  for (const key of Object.keys(target) as (keyof OrbParams)[]) {
    out[key] = current[key] + (target[key] - current[key]) * k;
  }
  return out;
}

export const INITIAL_PARAMS: OrbParams = BASE.idle;

// ------------------------------------------------------------------- colour

export type Rgb = [number, number, number];

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp01(t);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function clamp01(n: number): number {
  return n < 0 ? 0 : n > 1 ? 1 : n;
}
