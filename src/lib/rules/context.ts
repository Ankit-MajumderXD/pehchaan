// Sentence context for pattern matches: is a matched phrase a real request, or protective advice /
// a negated statement? A keyword alone is never treated as proof.
//
//   "Never share your OTP with anybody."          -> protective, not a request
//   "Tell me your OTP immediately."               -> a request
//   "OTP kisi ko mat batana" / "OTP शेयर न करें"     -> protective (Hindi puts the negation before the verb)
//   "Don't tell anyone, send the money."          -> "send the money" is still a request (clause break)
//   "If you do not pay now, you will be arrested" -> a threat, not advice (conditional)
//   "OTP batao nahi to account band"              -> a threat ("nahi to" = "or else")
//
// Only stages where negation changes the meaning are checked: PAYMENT (money and credentials) and FEAR.
// SECRECY patterns are themselves negated instructions ("don't tell anyone"), so they are never inverted;
// they are only set aside when the "secret" is the protected credential itself ("never tell anyone your OTP").

import type { Stage } from "../../types/analysis.ts";

const SENTENCE_END = /[.!?।\n]/;
const CLAUSE_BREAK = /[,;:]|\s(?:and|but|then|so|aur|lekin|par|phir|fir|और|लेकिन|फिर)\s/giu;

/** English negators that govern a following phrase. */
const EN_NEGATOR = /\b(?:never|don'?t|do not|dont|doesn'?t|does not|no|not|nobody|no one|none|won'?t|will not|shouldn'?t|should not|must not|mustn'?t|cannot|can'?t|nahi|nahin|kabhi bhi mat)\b/i;
/** A condition or "or else" turns a negation into a threat. */
const CONDITIONAL = /\b(?:if|unless|otherwise|or else|agar|warna|varna|nahi to|nahin to|नहीं तो|वरना|अगर)\b|(?:नहीं तो|वरना|अगर)/iu;
/** Hindi / Hinglish: negator directly before a verb ("mat batana", "na karein", "नहीं होगा"). */
const HI_NEGATED_VERB =
  /(?:^|\s)(?:mat|mt|nahi|nahin|na|kabhi nahi)\s+(?:[a-z]+\s+)?(?:kar|bata|de|do|dena|share|bhej|bol|dijiye|kijiye|ho|hoga|hogi|jayega|jaayega)[a-z]*\b/i;
const HI_NEGATED_VERB_DEVA =
  /(?:^|\s)(?:मत|नहीं|न)\s+(?:[\p{L}\p{M}]+\s+)?(?:कर|बता|दे|दें|दो|शेयर|भेज|बोल|हो|होगा|होगी|जाएगा)[\p{L}\p{M}]*/u;

export const INVERTIBLE_STAGES: ReadonlySet<Stage> = new Set<Stage>(["PAYMENT", "FEAR"]);

function sentenceBounds(text: string, start: number, end: number): [number, number] {
  let s = start;
  while (s > 0 && !SENTENCE_END.test(text[s - 1])) s--;
  let e = end;
  while (e < text.length && !SENTENCE_END.test(text[e])) e++;
  return [s, e];
}

/** Text in the same clause just before the match. */
function clauseBefore(text: string, sentenceStart: number, start: number, max = 56): string {
  const from = Math.max(sentenceStart, start - max);
  const before = text.slice(from, start);
  let cut = 0;
  for (const m of before.matchAll(CLAUSE_BREAK)) cut = (m.index ?? 0) + m[0].length;
  return before.slice(cut);
}

/** Text in the same clause just after the match. */
function clauseAfter(text: string, end: number, sentenceEnd: number, max = 32): string {
  const after = text.slice(end, Math.min(sentenceEnd, end + max));
  CLAUSE_BREAK.lastIndex = 0;
  const m = CLAUSE_BREAK.exec(after);
  CLAUSE_BREAK.lastIndex = 0;
  return m ? after.slice(0, m.index) : after;
}

/**
 * True when the match at [start, end) is negated or protective advice in its sentence,
 * so it should not count as a request or threat.
 */
export function isNegatedInContext(text: string, start: number, end: number): boolean {
  const [ss, se] = sentenceBounds(text, start, end);
  const sentence = text.slice(ss, se);
  const before = clauseBefore(text, ss, start);
  const after = clauseAfter(text, end, se);
  if (CONDITIONAL.test(before) || CONDITIONAL.test(after) || /\bif\b|\bagar\b|अगर/iu.test(text.slice(ss, start))) {
    return false;
  }
  if (EN_NEGATOR.test(before)) return true;
  if (HI_NEGATED_VERB.test(after) || HI_NEGATED_VERB_DEVA.test(after)) return true;
  // "kabhi bhi kisi ko OTP mat batana": the negated verb may sit a little further on in the sentence.
  if (/\bkabhi\b|कभी/iu.test(sentence) && (HI_NEGATED_VERB.test(text.slice(end, se)) || HI_NEGATED_VERB_DEVA.test(text.slice(end, se)))) {
    return true;
  }
  return false;
}

/** All matches of a pattern, in order (works for patterns without the g flag). */
export function allMatches(pattern: RegExp, text: string): RegExpExecArray[] {
  const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
  const re = new RegExp(pattern.source, flags);
  const out: RegExpExecArray[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out.push(m);
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}

/** The first match that is a real request or threat in context, or null. */
export function firstIntentMatch(pattern: RegExp, text: string, stage: Stage): RegExpExecArray | null {
  for (const m of allMatches(pattern, text)) {
    if (!INVERTIBLE_STAGES.has(stage) || !isNegatedInContext(text, m.index, m.index + m[0].length)) return m;
  }
  return null;
}

/** Sentences (as [start, end]) that contain protective advice about a matched credential or payment. */
export function protectiveSentence(text: string, start: number, end: number): [number, number] {
  return sentenceBounds(text, start, end);
}
