// The only place a risk score is computed. Fixed weights, fixed combos, fixed overrides.
// AI evidence may add stages, but only after its quote is found verbatim in the input.

import {
  STAGES,
  type FamilyVerification,
  type Indicator,
  type RiskFlag,
  type RiskLevel,
  type RiskResult,
  type Severity,
  type Stage,
} from "../../types/analysis.ts";
import {
  ARREST_PATTERN,
  CREDENTIAL_PATTERNS,
  FAMILY_PATTERN,
  STAGE_PATTERNS,
  VIDEO_PATTERN,
  toScanText,
} from "./patterns.ts";

export const STAGE_WEIGHTS: Record<Stage, number> = {
  PAYMENT: 30,
  SECRECY: 25,
  AUTHORITY: 20,
  FEAR: 20,
  URGENCY: 15,
  PRETEXT: 10,
};

export const COACH_ACTIONS: Record<Stage, string> = {
  PAYMENT: "Stop. Never share OTP, PIN or screen. No real bank or agency asks for this.",
  SECRECY: "Secrecy is the biggest red flag. Hang up and call them on the number you saved.",
  AUTHORITY: "Indian agencies do not arrest people over video calls. Hang up and call 1930.",
  FEAR: "Ask for their Pehchaan code before doing anything.",
  URGENCY: "Real emergencies survive a 2-minute callback.",
  PRETEXT: "Ask for their Pehchaan code.",
};

export const SECRECY_PAYMENT_BONUS = 15;
export const DIGITAL_ARREST_BONUS = 20;
export const BASE_LIMITATION = "Pattern-based assessment. Not proof of fraud.";

const NO_SIGNS_ACTION =
  "No warning signs found in these words. If they ask for money, hang up and call them back on the number you saved.";
const FAILED_CODE_ACTION =
  "Their Pehchaan code was wrong. Hang up now and call your family on the number you saved.";

export type AiEvidence = { stage: string; quote: string; explanation: string };

export type ScoreOptions = {
  /** Raw AI evidence. Items are kept only if their quote appears in the text. */
  aiEvidence?: readonly AiEvidence[];
  verification?: FamilyVerification;
};

/** Lowercase and collapse whitespace, for quote matching. */
export function normalise(text: string): string {
  return toScanText(text).toLowerCase().replace(/\s+/g, " ").trim();
}

export function levelFor(score: number): RiskLevel {
  if (score >= 75) return "CRITICAL";
  if (score >= 50) return "HIGH";
  if (score >= 25) return "MEDIUM";
  return "LOW";
}

function severityFor(stage: Stage): Severity {
  const w = STAGE_WEIGHTS[stage];
  if (w >= 25) return "HIGH";
  if (w >= 15) return "MEDIUM";
  return "LOW";
}

function isStage(value: string): value is Stage {
  return (STAGES as readonly string[]).includes(value);
}

/** Rule-based evidence: the first match of each pattern, quoted from the original text. */
export function findRuleIndicators(text: string): Indicator[] {
  const scan = toScanText(text);
  const out: Indicator[] = [];
  for (const { stage, pattern, explanation } of STAGE_PATTERNS) {
    const m = pattern.exec(scan);
    if (!m) continue;
    out.push({
      stage,
      quote: text.slice(m.index, m.index + m[0].length),
      explanation,
      source: "RULE",
      severity: severityFor(stage),
    });
  }
  return out;
}

/** Keep AI items with a known stage and a quote found verbatim (normalised) in the text. */
export function acceptAiEvidence(text: string, items: readonly AiEvidence[]): Indicator[] {
  const haystack = normalise(text);
  const out: Indicator[] = [];
  for (const item of items) {
    if (!item || typeof item.quote !== "string" || typeof item.stage !== "string") continue;
    if (!isStage(item.stage)) continue;
    const quote = item.quote.trim();
    const needle = normalise(quote);
    if (!needle || !haystack.includes(needle)) continue;
    out.push({
      stage: item.stage,
      quote,
      explanation: String(item.explanation ?? "").slice(0, 300),
      source: "AI",
      severity: severityFor(item.stage),
    });
  }
  return out;
}

function dedupe(indicators: Indicator[]): Indicator[] {
  const seen = new Set<string>();
  return indicators.filter((i) => {
    const key = `${i.stage}|${normalise(i.quote)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function summaryFor(level: RiskLevel, verification: FamilyVerification): string {
  if (verification === "FAILED") return "The Pehchaan code did not match. Treat this call as a scam.";
  switch (level) {
    case "CRITICAL":
      return "This matches a common scam pattern. Do not send money or share anything.";
    case "HIGH":
      return "Several scam warning signs. Stop and check before doing anything.";
    case "MEDIUM":
      return "Some warning signs. Pause and check with someone you trust.";
    default:
      return "No strong warning signs found in these words.";
  }
}

export function scoreText(text: string, options: ScoreOptions = {}): RiskResult {
  const verification = options.verification ?? "NONE";
  const indicators = dedupe([
    ...findRuleIndicators(text),
    ...acceptAiEvidence(text, options.aiEvidence ?? []),
  ]);

  const present = new Set(indicators.map((i) => i.stage));
  const stages = STAGES.filter((s) => present.has(s)); // already highest weight first

  const scan = toScanText(text);
  const flags: RiskFlag[] = [];
  let score = stages.reduce((sum, s) => sum + STAGE_WEIGHTS[s], 0);

  if (present.has("SECRECY") && present.has("PAYMENT")) score += SECRECY_PAYMENT_BONUS;
  if (present.has("AUTHORITY") && (VIDEO_PATTERN.test(scan) || ARREST_PATTERN.test(scan))) {
    score += DIGITAL_ARREST_BONUS;
    flags.push("DIGITAL_ARREST_PATTERN");
  }
  if (present.has("PAYMENT") && FAMILY_PATTERN.test(scan)) flags.push("ASK_FOR_CODE");

  score = Math.min(score, 100);

  // Overrides raise the score to the floor of the required level, so score and level agree.
  if (CREDENTIAL_PATTERNS.some((p) => p.test(scan))) score = Math.max(score, 50);
  if (verification === "VERIFIED") score = Math.max(score, 25);
  if (verification === "FAILED") score = Math.max(score, 75);

  const riskLevel = levelFor(score);

  let coachAction = stages.length > 0 ? COACH_ACTIONS[stages[0]] : NO_SIGNS_ACTION;
  if (verification === "FAILED") coachAction = FAILED_CODE_ACTION;

  const recommendations = [
    "Hang up and call your trusted person on the number you saved.",
    "Never share OTP, PIN or your screen with anyone on a call.",
    "If you have lost money or shared details, call 1930 right away.",
  ];
  const verificationSteps = [
    "Hang up. Call the person back on the number you already have saved.",
    "Ask for their Pehchaan code.",
    "Ask a question only your real family member would know.",
  ];
  const limitations = [BASE_LIMITATION];
  if (verification === "VERIFIED") {
    limitations.push("A correct code is a good sign, but a request for money still needs care.");
  }

  return {
    riskLevel,
    riskScore: score,
    stages,
    summary: summaryFor(riskLevel, verification),
    indicators,
    flags,
    verification,
    coachAction,
    recommendations,
    verificationSteps,
    limitations,
  };
}
