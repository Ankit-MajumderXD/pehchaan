// Forwarded-message check: the shared scoring engine + message rules + offline link inspection.
// Three outcomes, explained with the exact evidence. Nothing here can confirm that a claim is true or false.

import type { RiskResult } from "../../types/analysis.ts";
import { BASE_LIMITATION, scoreText } from "../rules/score.ts";
import { findMessageRules, type RuleHit } from "./categories.ts";
import { extractUrls, inspectUrl, type UrlReport } from "../url/inspect.ts";

export type MessageOutcome = "NO_STRONG_SIGNS" | "NEEDS_VERIFICATION" | "HIGH_CONCERN";
export type MessageSource = "pasted" | "screenshot-ocr" | "shared";

export const MESSAGE_OUTCOME_COPY: Record<MessageOutcome, { title: string; sentence: string }> = {
  NO_STRONG_SIGNS: {
    title: "No strong warning signs",
    sentence: "Nothing strongly suspicious was identified in the available text. This does not establish that the claim is genuine.",
  },
  NEEDS_VERIFICATION: {
    title: "Needs verification",
    sentence: "Some warning signs were identified. Verify the source independently before acting or sharing.",
  },
  HIGH_CONCERN: {
    title: "High concern",
    sentence:
      "This content contains multiple indicators commonly associated with scams. Do not send money, share credentials or forward it until independently verified.",
  },
};

export type Evidence = { id: string; title: string; quote?: string; why: string; tone: "red" | "amber" | "neutral" };

export type MessageAssessment = {
  outcome: MessageOutcome;
  evidence: Evidence[];
  risk: RiskResult;
  rules: RuleHit[];
  urls: UrlReport[];
  checked: string[];
  notVerified: string[];
  actions: string[];
  /** Ids from india-cyber-safety/knowledge.ts to show. */
  resourceIds: string[];
};

export const MESSAGE_TEXT_MAX = 8000;

export function assessMessage(input: { text: string; source: MessageSource; extraUrls?: readonly string[] }): MessageAssessment {
  const text = input.text.slice(0, MESSAGE_TEXT_MAX);
  const risk = scoreText(text);
  const rules = findMessageRules(text);
  const urlList = [...new Set([...extractUrls(text), ...(input.extraUrls ?? []).map((u) => u.trim()).filter(Boolean)])].slice(0, 20);
  const urls = urlList.map(inspectUrl);

  const evidence: Evidence[] = [];
  for (const ind of risk.indicators) {
    evidence.push({ id: `stage-${ind.stage}`, title: ind.explanation, quote: ind.quote, why: whyForStage(ind.stage), tone: ind.severity === "HIGH" ? "red" : ind.severity === "MEDIUM" ? "amber" : "neutral" });
  }
  for (const hit of rules) {
    evidence.push({ id: `rule-${hit.rule.id}`, title: hit.rule.title, quote: hit.quote, why: hit.rule.detail, tone: hit.rule.tone });
  }
  for (const u of urls) {
    for (const f of u.findings) {
      evidence.push({ id: `url-${u.raw}-${f.id}`, title: f.title, quote: u.displayHost ?? u.raw, why: f.detail, tone: f.tone });
    }
  }

  const redRules = rules.filter((r) => r.rule.tone === "red").length;
  const redUrl = urls.some((u) => u.findings.some((f) => f.tone === "red"));
  const amberAny = rules.length > 0 || urls.some((u) => u.findings.some((f) => f.tone !== "neutral"));
  const scamStages = risk.stages.length;

  let outcome: MessageOutcome = "NO_STRONG_SIGNS";
  if (
    risk.riskLevel === "HIGH" ||
    risk.riskLevel === "CRITICAL" ||
    redRules >= 2 ||
    (redRules >= 1 && (scamStages >= 1 || redUrl)) ||
    (redUrl && scamStages >= 1)
  ) {
    outcome = "HIGH_CONCERN";
  } else if (risk.riskLevel === "MEDIUM" || amberAny || redUrl || scamStages > 0) {
    outcome = "NEEDS_VERIFICATION";
  }

  const checked = [
    "The words, for common scam patterns in English, Hindi and Hinglish",
    "Claims about government schemes, banking, jobs, donations and viral news",
  ];
  if (urls.length) checked.push(`${urls.length === 1 ? "The link's" : `${urls.length} links'`} address structure (without opening ${urls.length === 1 ? "it" : "them"})`);
  if (input.source === "screenshot-ocr") checked.push("Words read from the screenshot on this phone");

  const notVerified = [
    "Whether the claim is true. Pehchaan does not fact-check news or confirm government announcements.",
    "Who really sent the message.",
  ];
  if (urls.length) notVerified.push("Where the links lead, or whether the sites are safe. Links were not opened or sent to any scanning service.");
  if (rules.some((r) => r.rule.category === "payment-proof")) notVerified.push("Whether any payment happened. Check inside your own bank or UPI app.");
  if (input.source === "screenshot-ocr") notVerified.push("Whether the screenshot is genuine or edited.");
  notVerified.push(BASE_LIMITATION);

  const actions: string[] = [];
  if (outcome !== "NO_STRONG_SIGNS") actions.push("Do not click links, pay, or share OTP, PIN or passwords because of this message.");
  if (rules.some((r) => r.rule.category === "government-scheme")) actions.push("Look the scheme up yourself on an official .gov.in website.");
  if (rules.some((r) => r.rule.category === "banking") || risk.stages.includes("PAYMENT")) actions.push("Contact your bank only through its official app or the number on your card.");
  if (rules.some((r) => r.rule.category === "payment-proof")) actions.push("Open your own bank or UPI app to see if money really arrived.");
  if (rules.some((r) => r.rule.id === "forward-pressure") || outcome !== "NO_STRONG_SIGNS") actions.push("Do not forward it until you have checked it.");
  if (risk.flags.includes("ASK_FOR_CODE")) actions.push("If it claims to be family, call them on the number you already have saved.");
  actions.push("If you already paid or shared details, call 1930 now.");

  const resourceIds = outcome === "NO_STRONG_SIGNS" ? ["helpline-1930"] : ["helpline-1930", "ncrp", "chakshu"];

  return { outcome, evidence, risk, rules, urls, checked, notVerified, actions: [...new Set(actions)], resourceIds };
}

function whyForStage(stage: string): string {
  switch (stage) {
    case "PAYMENT":
      return "Requests for money, OTPs, PINs or link clicks are how scams take money.";
    case "SECRECY":
      return "Keeping you from checking with others is a classic scam move.";
    case "AUTHORITY":
      return "Scammers pretend to be officials or banks so you obey quickly.";
    case "FEAR":
      return "Frightening news stops people from thinking clearly.";
    case "URGENCY":
      return "Deadlines leave no time to verify.";
    default:
      return "Explains away an unfamiliar number or sender.";
  }
}
