// Live Demo Lab analysis: the demo transcript goes through the SAME engine as the Live Call Coach
// (score.ts for the level, timeline.ts for events and alerts). This file only chooses friendly words for
// what the engine found: it never computes or fakes a score.

import type { RiskResult, Stage } from "../../types/analysis.ts";
import { BASE_LIMITATION, asksForCredentials, scoreText } from "../rules/score.ts";
import { FAMILY_PATTERN } from "../rules/patterns.ts";
import { buildTimeline, currentAlert, type SafetyAlert, type TimelineEvent } from "../intelligence/timeline.ts";
import { allSegments, transcriptText, type TranscriptState } from "../transcription/segments.ts";

export type Notice = { stage: Stage; message: string; quote: string; partial: boolean };
export type Guidance = { id: string; detected: string; why: string; action: string };

export type DemoAnalysis = {
  text: string;
  result: RiskResult;
  timeline: TimelineEvent[];
  alert: SafetyAlert | null;
  /** One calm line per warning sign, in the order they appeared, with the exact words. */
  notices: Notice[];
  /** What to do, for what was detected. */
  guidance: Guidance[];
  notVerified: string[];
};

const ACCOUNT_THREAT = /block|band|frozen|freeze|suspend|deactivat|disconnect|close/i;
const CREDENTIAL_WORD = /otp|pin|password|code|cvv|one.?time/i;
const POLICE_WORD = /police|cyber|cbi|customs|officer|inspector|department|court|warrant|ncb|ed\b/i;
const BANK_WORD = /bank|kyc|upi/i;

export function noticeFor(event: TimelineEvent): string {
  switch (event.stage) {
    case "PAYMENT":
      return CREDENTIAL_WORD.test(event.quote) ? "Sensitive credential request detected." : "Request to send money detected.";
    case "FEAR":
      return ACCOUNT_THREAT.test(event.quote) ? "Possible account-threat language detected." : "Frightening news or a threat detected.";
    case "SECRECY":
      return "Secrecy and isolation language detected.";
    case "AUTHORITY":
      return BANK_WORD.test(event.quote) ? "Claim to be calling from a bank detected." : "Claim of official authority detected.";
    case "URGENCY":
      return "Pressure to act immediately detected.";
    case "PRETEXT":
      return "A story to explain an unfamiliar number detected.";
  }
}

export const NOT_VERIFIED = [
  "Who the caller really is.",
  "Whether the voice is a real person or computer-generated. Pehchaan does not detect voice cloning.",
  "Whether anything the caller said is true.",
  BASE_LIMITATION,
];

export function guidanceFor(result: RiskResult, text: string, timeline: readonly TimelineEvent[]): Guidance[] {
  const out: Guidance[] = [];
  const quote = (stage: Stage) => timeline.find((e) => e.stage === stage)?.quote ?? "";
  const why = (stage: Stage) => result.indicators.find((i) => i.stage === stage)?.explanation ?? "";
  const has = (stage: Stage) => result.stages.includes(stage);
  const credentials = asksForCredentials(text);

  if (credentials && /upi\s*pin|\bpin\b/i.test(text)) {
    out.push({
      id: "upi-pin",
      detected: `A request for your PIN: “${quote("PAYMENT")}”`,
      why: "Your UPI PIN only ever sends money out. Nobody genuine needs it.",
      action: "Never reveal your UPI PIN. Verify unexpected payment requests inside your official UPI application.",
    });
  }
  if (credentials && /otp|one.?time|code|password/i.test(text)) {
    out.push({
      id: "otp",
      detected: `A request for a one-time password or code: “${quote("PAYMENT")}”`,
      why: why("PAYMENT") || "An OTP lets someone take money or control of your account.",
      action: "Never share your OTP. Your bank will not need you to reveal it over an unsolicited call.",
    });
  }
  if (has("AUTHORITY")) {
    const q = quote("AUTHORITY");
    out.push(
      POLICE_WORD.test(q) && !BANK_WORD.test(q)
        ? {
            id: "police",
            detected: `A claim of official authority: “${q}”`,
            why: "Fake officials use threats so you obey quickly. Indian agencies do not demand money over a call.",
            action: "Do not transfer money because of a threat. Verify the caller's identity through official channels.",
          }
        : {
            id: "bank",
            detected: `A claim to be calling from a bank: “${q}”`,
            why: why("AUTHORITY"),
            action: "End the call and contact your bank yourself, on the number printed on your card or in its official app.",
          },
    );
  }
  if (has("FEAR") && ACCOUNT_THREAT.test(quote("FEAR"))) {
    out.push({
      id: "account-threat",
      detected: `A threat to block your account: “${quote("FEAR")}”`,
      why: "Banks do not block accounts over a phone call. The threat is there to rush you.",
      action: "Check your account only in your bank's official app, not on the call.",
    });
  }
  const familyLike = result.flags.includes("ASK_FOR_CODE") || (has("PAYMENT") && has("FEAR") && !has("AUTHORITY") && !credentials) || (FAMILY_PATTERN.test(text) && has("PAYMENT"));
  if (familyLike) {
    out.push({
      id: "family",
      detected: `Someone in trouble asking for money: “${quote("FEAR") || quote("PAYMENT")}”`,
      why: "Scammers pretend to be a relative in an emergency, sometimes with a copied voice.",
      action: "Pause and independently contact your family member using a number you already trust. Ask for your Family Code if you have one.",
    });
  } else if (has("PAYMENT") && !credentials) {
    out.push({
      id: "money",
      detected: `A request to send money: “${quote("PAYMENT")}”`,
      why: why("PAYMENT"),
      action: "Do not transfer money under pressure. A real request can wait while you check.",
    });
  }
  if (has("SECRECY")) {
    out.push({
      id: "secrecy",
      detected: `A request for secrecy: “${quote("SECRECY")}”`,
      why: "Keeping you from talking to anyone stops you from checking.",
      action: "Requests to hide a financial transaction from family or trusted people are a warning sign. Verify independently.",
    });
  }
  if (has("URGENCY")) {
    out.push({
      id: "urgency",
      detected: `Pressure to act now: “${quote("URGENCY")}”`,
      why: why("URGENCY"),
      action: "Slow down. Real emergencies survive a two-minute check.",
    });
  }
  return out;
}

export function analyseDemo(transcript: TranscriptState): DemoAnalysis {
  const text = transcriptText(transcript);
  const result = scoreText(text);
  const timeline = buildTimeline(allSegments(transcript).map((s) => ({ ...s, origin: "speech" as const })));
  const notices = timeline.map((e) => ({ stage: e.stage, message: noticeFor(e), quote: e.quote, partial: e.partial }));
  return {
    text,
    result,
    timeline,
    alert: text.trim() ? currentAlert(result, text) : null,
    notices,
    guidance: guidanceFor(result, text, timeline),
    notVerified: NOT_VERIFIED,
  };
}

/** The demo's configured critical condition: the engine reaches CRITICAL. */
export function reachedCritical(result: RiskResult): boolean {
  return result.riskLevel === "CRITICAL";
}
