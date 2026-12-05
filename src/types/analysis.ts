// Shared types for the scam-pattern engine. See CLAUDE.md "RiskResult shape".

export const STAGES = ["PAYMENT", "SECRECY", "AUTHORITY", "FEAR", "URGENCY", "PRETEXT"] as const;
export type Stage = (typeof STAGES)[number];

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type Severity = "LOW" | "MEDIUM" | "HIGH";
export type RiskFlag = "ASK_FOR_CODE" | "DIGITAL_ARREST_PATTERN";
export type EvidenceSource = "RULE" | "AI";

/** Result of checking a caller's Pehchaan code, if the user did one. */
export type FamilyVerification = "NONE" | "VERIFIED" | "FAILED";

/** One piece of evidence: the exact words found in the text, and why they matter. */
export type Indicator = {
  stage: Stage;
  /** Exact text as it appears in the input. */
  quote: string;
  explanation: string;
  source: EvidenceSource;
  severity: Severity;
};

export type RiskResult = {
  riskLevel: RiskLevel;
  /** 0–100, a weighted count of warning signs. Not a probability of fraud. Set only by score.ts. */
  riskScore: number;
  /** Stages found, highest weight first. */
  stages: Stage[];
  summary: string;
  indicators: Indicator[];
  flags: RiskFlag[];
  verification: FamilyVerification;
  /** The single next action to show the user. */
  coachAction: string;
  recommendations: string[];
  verificationSteps: string[];
  /** Always includes "Pattern-based assessment. Not proof of fraud." */
  limitations: string[];
};
