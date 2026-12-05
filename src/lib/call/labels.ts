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

export const LEVEL_COPY: Record<RiskLevel, { title: string; level: string }> = {
  LOW: { title: "No strong warning signs yet", level: "Low" },
  MEDIUM: { title: "Be careful", level: "Medium" },
  HIGH: { title: "Warning: scam signs", level: "High" },
  CRITICAL: { title: "Danger: this looks like a scam", level: "Very high" },
};

export const FLAG_COPY: Record<RiskFlag, string> = {
  ASK_FOR_CODE: "They say they are family and want money. Ask for their Pehchaan code, or hang up and call them on the number you saved.",
  DIGITAL_ARREST_PATTERN: "Police never arrest anyone over a phone or video call. This is a known scam called 'digital arrest'.",
};
