// Detection patterns for the six scam-hook stages.
// Pure data: English and romanised Hindi (Hinglish) phrases that scammers use.
// Matching runs on text where curly apostrophes are replaced by straight ones
// (same length, so match positions still point at the original text).

import type { Stage } from "../../types/analysis.ts";

export type StagePattern = {
  stage: Stage;
  pattern: RegExp;
  explanation: string;
};

const DONT = "(?:don'?t|do not|dont|never)";

/**
 * Let a written space match any run of whitespace (transcripts often have double
 * spaces or line breaks). " ?" becomes "\s*" (optional), " " becomes "\s+".
 * Patterns must not put a literal space inside a [character class].
 */
function flex(re: RegExp): RegExp {
  return new RegExp(re.source.replace(/ \?/g, "\\s*").replace(/ /g, "\\s+"), re.flags);
}

const RAW_STAGE_PATTERNS: readonly StagePattern[] = [
  // PAYMENT
  {
    stage: "PAYMENT",
    pattern: /\b(?:send|transfer|pay|deposit|bhej\w*)\s+(?:me\s+|us\s+|the\s+|some\s+)?(?:money|amount|rupees|rs\.?|funds|payment|paise|paisa)\b/i,
    explanation: "They are asking you to send money.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:paise|paisa|rupaye|rupees|money)\s+(?:jaldi\s+|abhi\s+)?(?:bhej\w*|transfer\s+kar\w*|de\s?do|dedo|chahiye)/i,
    explanation: "They are asking you to send money.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:upi|gpay|google pay|phonepe|paytm|bhim)\b/i,
    explanation: "They want a payment through a UPI app.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:otp|one[-\s]?time password|cvv)\b/i,
    explanation: "No real bank, agency or relative needs your OTP.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:upi |atm )?pin\b(?!\s*code)/i,
    explanation: "No real bank, agency or relative needs your PIN.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:anydesk|any desk|team ?viewer|quick ?support|screen ?shar(?:e|ing)|share (?:your|the) screen)\b/i,
    explanation: "Screen-sharing apps let a stranger control your phone.",
  },
  {
    stage: "PAYMENT",
    pattern: /\bgift ?cards?\b/i,
    explanation: "Gift cards are a common way scammers take money.",
  },
  {
    stage: "PAYMENT",
    pattern: /\b(?:safe|secure|safety|verification|rbi) account\b/i,
    explanation: "There is no such thing as a 'safe account'. This is a scam phrase.",
  },
  {
    stage: "PAYMENT",
    pattern: /\bscan (?:this |the )?qr\b|\bqr code\b/i,
    explanation: "Scanning a QR code can send money out of your account.",
  },

  // SECRECY
  {
    stage: "SECRECY",
    pattern: new RegExp(`\\b${DONT} (?:tell|inform) (?:anyone|anybody|your|mom|dad|papa|mummy|family|the police|police)\\b`, "i"),
    explanation: "They want you to keep this secret from people who could help.",
  },
  {
    stage: "SECRECY",
    pattern: new RegExp(`\\b${DONT} (?:call|contact|message) (?:anyone|anybody|your|family|the police|police|anyone else)\\b`, "i"),
    explanation: "They want to stop you from checking with anyone.",
  },
  {
    stage: "SECRECY",
    pattern: /\bkeep (?:this|it) (?:a )?secret\b|\bbetween (?:you and me|us only)\b|\bconfidential\b/i,
    explanation: "They want you to keep this secret.",
  },
  {
    stage: "SECRECY",
    pattern: new RegExp(`\\bstay on (?:the )?(?:video|call|line)\\b|\\b${DONT} (?:hang up|disconnect|cut the call)\\b`, "i"),
    explanation: "They want to keep you on the line so you cannot check.",
  },
  {
    stage: "SECRECY",
    pattern: /\b(?:kisi\s+ko|ko)\s+(?:mat|na|mt|nahi)\s+(?:batana|batao|bolna|kehna)\b/i,
    explanation: "They want you to keep this secret from people who could help.",
  },
  {
    stage: "SECRECY",
    pattern: /\b(?:call|phone)\s+(?:mat|na|mt)\s+(?:karna|karo|kaatna|katna|kaato|rakhna)\b/i,
    explanation: "They want to stop you from hanging up or calling anyone.",
  },

  // AUTHORITY
  {
    stage: "AUTHORITY",
    pattern: /\b(?:police|cbi|customs|rbi|reserve bank|trai|ncb|narcotics bureau|income tax|cyber ?(?:crime|cell)|enforcement directorate)\b/i,
    explanation: "They claim to be from a government agency.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\bED\b/,
    explanation: "They claim to be from a government agency.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\b(?:inspector|officer|commissioner|judge|court|warrant|thana)\b/i,
    explanation: "They claim official authority to pressure you.",
  },
  {
    stage: "AUTHORITY",
    pattern: /\b(?:courier|parcel|fedex|dhl)\b/i,
    explanation: "The 'parcel in your name' story is a common scam opening.",
  },

  // FEAR
  {
    stage: "FEAR",
    pattern: /\b(?:accident|hospital|injured|bleeding|surgery|kidnap\w*)\b/i,
    explanation: "They describe an emergency to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:arrest\w*|giraftar\w*|jail|fir|case (?:registered|filed))\b/i,
    explanation: "They threaten arrest or a police case to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:drugs?|money laundering)\b/i,
    explanation: "They say something illegal was found to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:account|card|sim|number|aadhaar)\s+(?:will be\s+|is\s+|has been\s+|ho jayega\s+)?(?:blocked|suspended|frozen|deactivated|band)\b/i,
    explanation: "They threaten to block your account to scare you.",
  },
  {
    stage: "FEAR",
    pattern: /\b(?:in (?:big )?trouble|mushkil mein|musibat|bachao|please help)\b/i,
    explanation: "They say someone is in trouble to scare you.",
  },

  // URGENCY
  {
    stage: "URGENCY",
    pattern: /\b(?:immediately|right now|urgent(?:ly)?|asap|as soon as possible|quickly|hurry|no time|last chance)\b/i,
    explanation: "They rush you so you do not stop to think.",
  },
  {
    stage: "URGENCY",
    pattern: /\bwithin (?:\d+|one|an|a|two|ten|half an?)\s*(?:minutes?|mins?|hours?|hrs?)\b/i,
    explanation: "They set a deadline so you do not stop to think.",
  },
  {
    stage: "URGENCY",
    pattern: /\b(?:abhi|jaldi|turant|fauran|foran)\b/i,
    explanation: "They rush you so you do not stop to think.",
  },

  // PRETEXT
  {
    stage: "PRETEXT",
    pattern: /\b(?:new number|naya number|save (?:this|my new) number|dusre number se)\b/i,
    explanation: "A 'new number' story is used to explain why the voice or number is unfamiliar.",
  },
  {
    stage: "PRETEXT",
    pattern: /\bphone (?:broke|is broken|got broken|was stolen|got stolen|is lost|kharab|toot gaya|gir gaya|kho gaya)\b/i,
    explanation: "A 'broken phone' story is used to explain an unfamiliar number.",
  },
  {
    stage: "PRETEXT",
    pattern: /\b(?:friend'?s (?:phone|number|mobile)|dost ka (?:phone|number|mobile)|kisi aur ka phone)\b/i,
    explanation: "Calling from 'a friend's phone' explains an unfamiliar number.",
  },
];

export const STAGE_PATTERNS: readonly StagePattern[] = RAW_STAGE_PATTERNS.map((p) => ({
  ...p,
  pattern: flex(p.pattern),
}));

/** Asks for OTP, PIN or screen access. Any match forces at least HIGH. */
export const CREDENTIAL_PATTERNS: readonly RegExp[] = [
  /\b(?:otp|one[-\s]?time password|cvv)\b/i,
  /\b(?:upi |atm )?pin\b(?!\s*code)/i,
  /\b(?:anydesk|any desk|team ?viewer|quick ?support|screen ?shar(?:e|ing)|share (?:your|the) screen)\b/i,
].map(flex);

/** The caller claims to be a relative. */
export const FAMILY_PATTERN =
  /\b(?:papa|mummy|mumma|mom|mother|dad|daddy|father|beta|beti|son|daughter|bhai|bhaiya|didi|sister|brother|nana|nani|dada|dadi|grandson|granddaughter|grandma|grandpa|chacha|mama|mausi)\b/i;

/** Video call or arrest language, used with AUTHORITY for the digital-arrest combo. */
export const VIDEO_PATTERN = flex(/\b(?:video (?:call|calling)|on video|skype|camera on)\b/i);
export const ARREST_PATTERN = flex(/\b(?:arrest\w*|giraftar\w*|digital arrest|warrant)\b/i);

/** Replace curly apostrophes with straight ones. Keeps the same length. */
export function toScanText(text: string): string {
  return text.replace(/[‘’]/g, "'");
}
