// Turns a code check into plain-English copy and a risk result from the one scoring engine.

import type { RiskResult } from "../../types/analysis.ts";
import { scoreText } from "../rules/score.ts";

export const VERIFIED_MESSAGE =
  "Identity check passed. This shows they have your Family Code. It does not prove the request is genuine, so still double-check before you pay.";
export const FAILED_MESSAGE =
  "The code doesn't match. Do not pay. Contact your family member using a number you already trust.";

export type CodeCheck = {
  matched: boolean;
  message: string;
  /** From score.ts: FAILED is always CRITICAL; VERIFIED never goes below MEDIUM. */
  risk: RiskResult;
};

/**
 * requestText is what the caller is asking for (optional). A matching code never lowers
 * the risk of a payment or secrecy request: it only confirms who is speaking.
 */
export function codeCheckResult(matched: boolean, requestText = ""): CodeCheck {
  return {
    matched,
    message: matched ? VERIFIED_MESSAGE : FAILED_MESSAGE,
    risk: scoreText(requestText, { verification: matched ? "VERIFIED" : "FAILED" }),
  };
}
