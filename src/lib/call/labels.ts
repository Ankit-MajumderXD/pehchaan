// Plain-English wording for the Live Call Coach. No jargon on screen.

import type { RiskFlag, RiskLevel, Stage } from "../../types/analysis.ts";

/** What each warning sign means, in words a scared non-technical person understands. */
export const STAGE_LABELS: Record<Stage, string> = {
  PAYMENT: "Asking for money, OTP or PIN",
  SECRECY: "Telling you to keep it secret",
  AUTHORITY: "Claiming to be police or an official",
  FEAR: "Scaring you with bad news",
  URGENCY: "Rushing you",
  PRETEXT: "Explaining a new or strange number",
};

/** title: short heading; level: shown as "<level> concern"; note: one calm sentence about what was found. */
export const LEVEL_COPY: Record<RiskLevel, { title: string; level: string; note: string }> = {
  LOW: {
    title: "No strong warning signs yet",
    level: "Low",
    note: "Nothing strongly suspicious has been identified so far. Still verify unexpected requests.",
  },
  MEDIUM: {
    title: "Be careful",
    level: "Medium",
    note: "Something deserves a closer look. Take a moment before responding.",
  },
  HIGH: {
    title: "Warning: scam signs",
    level: "High",
    note: "This conversation contains signs of pressure or manipulation. Verify independently before taking action.",
  },
  CRITICAL: {
    title: "Danger: this looks like a scam",
    level: "Very high",
    note: "Pause. Do not send money, share an OTP or install an app until you independently verify the request.",
  },
};

export const FLAG_COPY: Record<RiskFlag, string> = {
  ASK_FOR_CODE: "They say they are family and want money. Ask for their Pehchaan code, or hang up and call them on the number you saved.",
  DIGITAL_ARREST_PATTERN: "Police never arrest anyone over a phone or video call. This is a known scam called 'digital arrest'.",
};
