// Detection timeline and calm alerts, derived from transcript (or OCR) segments with the one scoring
// engine. The timeline is a pure function of the current segments: a partial that becomes final keeps
// its id, so its event is updated in place, and repeated partial updates never add duplicate events.

import type { RiskResult, Stage } from "../../types/analysis.ts";
import { STAGE_LABELS } from "../call/labels.ts";
import { asksForCredentials, findRuleIndicators } from "../rules/score.ts";

/** Anything with text and a time: transcript segments, OCR frames, pasted lines. */
export type EvidenceSource = {
  id: string;
  text: string;
  /** Position in the audio/video, in ms, when the source reports it. */
  startMs?: number;
  /** When Pehchaan received it, in ms since the session started. */
  receivedAtMs: number;
  state?: "partial" | "committed";
  /** Where the words came from, for the person: "speech", "on screen", "message". */
  origin?: "speech" | "screen" | "message";
};

export type TimelineEvent = {
  /** One event per warning sign: the first time it appeared. */
  key: Stage;
  stage: Stage;
  /** The exact words that triggered it. */
  quote: string;
  explanation: string;
  sourceId: string;
  /** ms; startMs when the source gave one, otherwise arrival time. */
  atMs: number;
  timeKind: "media" | "arrival";
  partial: boolean;
  origin: EvidenceSource["origin"];
  headline: string;
};

/** Short, calm headline for each warning sign. */
export const EVENT_HEADLINES: Record<Stage, string> = {
  PAYMENT: "Request for money or account details",
  SECRECY: "Asked to keep it secret",
  AUTHORITY: "Claims to be an official or your bank",
  FEAR: "Threat or frightening news",
  URGENCY: "Pressure to act quickly",
  PRETEXT: "Story about a new or borrowed number",
};

export function buildTimeline(sources: readonly EvidenceSource[]): TimelineEvent[] {
  const events = new Map<Stage, TimelineEvent>();
  for (const src of sources) {
    for (const ind of findRuleIndicators(src.text)) {
      if (events.has(ind.stage)) continue;
      const credential = ind.stage === "PAYMENT" && asksForCredentials(src.text);
      events.set(ind.stage, {
        key: ind.stage,
        stage: ind.stage,
        quote: ind.quote,
        explanation: ind.explanation,
        sourceId: src.id,
        atMs: src.startMs ?? src.receivedAtMs,
        timeKind: src.startMs !== undefined ? "media" : "arrival",
        partial: src.state === "partial",
        origin: src.origin,
        headline: credential ? "Request for an OTP, PIN, code or password" : EVENT_HEADLINES[ind.stage],
      });
    }
  }
  return [...events.values()].sort((a, b) => a.atMs - b.atMs);
}

export type SafetyAlert = { tone: "calm" | "warning" | "critical"; title: string; message: string; stages: Stage[] };

export const ALERT_TITLES: Record<SafetyAlert["tone"], string> = {
  calm: "Worth a look.",
  warning: "Take a moment.",
  critical: "Pause for a moment.",
};

/** How each warning sign reads inside a sentence ("signs of urgency and ..."). */
const SIGN_PHRASES: Record<Stage, string> = {
  PAYMENT: "pressure to send money",
  SECRECY: "a request to keep it secret",
  AUTHORITY: "a claim of official authority",
  FEAR: "frightening news",
  URGENCY: "urgency",
  PRETEXT: "an explanation for an unfamiliar number",
};

/**
 * One calm sentence about the most important thing found so far, or null when nothing was found.
 * The level comes from score.ts; this only chooses words.
 */
export function currentAlert(result: RiskResult, text: string): SafetyAlert | null {
  const stages = result.stages;
  if (stages.length === 0) return null;
  const tone = result.riskLevel === "CRITICAL" ? "critical" : result.riskLevel === "LOW" ? "calm" : "warning";
  const credentials = asksForCredentials(text);
  let message: string;
  if (stages.length >= 3) message = "Multiple warning signs have appeared in this conversation. Verify independently before responding.";
  else if (stages.length === 2) {
    const phrase = (s: Stage) => (s === "PAYMENT" && credentials ? "a request for sensitive information" : SIGN_PHRASES[s]);
    // Mention the gentler sign first, so the sentence ends on the request that matters most.
    const [a, b] = [...stages].reverse();
    message = `This conversation contains signs of ${phrase(a)} and ${phrase(b)}. Verify independently before responding.`;
    if (credentials) message = `${message} No genuine caller needs your OTP or PIN.`;
  } else if (credentials) message = "Pause for a moment. A request for your OTP, PIN or a code was detected.";
  else if (stages.includes("PAYMENT")) message = "This conversation includes pressure to transfer money.";
  else if (stages.includes("SECRECY")) message = "The speaker is asking you to keep the request secret. Verify independently.";
  else if (stages.includes("AUTHORITY")) message = "The speaker claims to be an official. Officials never ask for money or codes on a call.";
  else if (stages.includes("FEAR")) message = "The speaker is using frightening news. Take a breath and check independently.";
  else if (stages.includes("URGENCY")) message = "You are being rushed. A real emergency can wait for a two-minute check.";
  else message = `${STAGE_LABELS[stages[0]]}. Verify independently.`;
  return { tone, title: ALERT_TITLES[tone], message, stages };
}

/** m:ss for a time in ms. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
