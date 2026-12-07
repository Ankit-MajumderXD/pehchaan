// Rules for forwarded messages (WhatsApp, SMS) beyond the call patterns in rules/patterns.ts.
// English, Hinglish and Devanagari Hindi. A match is a reason to verify, never proof that a claim is false.

import { deva } from "../rules/patterns.ts";
import { firstIntentMatch } from "../rules/context.ts";

export type MessageCategory = "government-scheme" | "banking" | "job" | "social-engineering" | "viral-claim" | "payment-proof";
export type RuleTone = "red" | "amber";

export type MessageRule = {
  id: string;
  category: MessageCategory;
  title: string;
  detail: string;
  tone: RuleTone;
  patterns: RegExp[];
};

export const CATEGORY_LABELS: Record<MessageCategory, string> = {
  "government-scheme": "Government scheme claim",
  banking: "Banking and UPI",
  job: "Job offer",
  "social-engineering": "Pressure and emotion",
  "viral-claim": "Viral claim",
  "payment-proof": "Payment screenshot",
};

export const MESSAGE_RULES: readonly MessageRule[] = [
  // Government schemes
  {
    id: "free-govt-benefit",
    category: "government-scheme",
    title: "Promises a free government benefit",
    detail: "Free laptops, cash grants or subsidies 'for everyone' are a common hook. Check only on an official .gov.in website.",
    tone: "amber",
    patterns: [
      /\b(?:free|muft)\s+(?:laptop|mobile|smartphone|scooty|tablet|recharge|ration|gas cylinder)\b/i,
      /\b(?:government|govt|sarkar|sarkari|pm|modi)\b.{0,40}\b(?:giving|dega|degi|de rahi|scheme|yojana)\b.{0,40}\b(?:₹|rs\.?|rupees|free|cash|grant|subsidy)/i,
      /\b(?:yojana|scheme)\b.{0,30}\b(?:₹|rs\.?)\s?\d/i,
      deva("(?:मुफ़्त|फ्री) (?:लैपटॉप|मोबाइल|स्कूटी|रिचार्ज)"),
      deva("सरकार[\\p{L}\\p{M}]* .{0,30}(?:योजना|स्कीम)"),
    ],
  },
  {
    id: "register-to-claim",
    category: "government-scheme",
    title: "Asks you to register through a link to claim it",
    detail: "Real schemes do not ask you to register through forwarded links or pay a fee to claim.",
    tone: "red",
    patterns: [
      /\b(?:register|apply|claim|fill (?:the )?form)\b.{0,40}\b(?:link|here|below|now)\b/i,
      /\b(?:last date|registration closes|limited seats|only today)\b/i,
      deva("(?:रजिस्ट्रेशन|आवेदन|क्लेम) .{0,30}(?:लिंक|यहाँ|नीचे)"),
    ],
  },
  {
    id: "tax-refund",
    category: "government-scheme",
    title: "Offers a tax refund or pending payment",
    detail: "Refund messages with links are a common trick. Check refunds only on incometax.gov.in after logging in yourself.",
    tone: "red",
    patterns: [/\b(?:income ?tax|itr|tax|gst)\s+refund\b|\brefund (?:of|amount)\b.{0,30}(?:₹|rs\.?|approved|pending)/i, deva("(?:टैक्स|आयकर) रिफंड")],
  },
  {
    id: "scholarship",
    category: "government-scheme",
    title: "Promises a scholarship or prize",
    detail: "Unexpected scholarships, lottery wins or prizes that need a fee or your details are scams.",
    tone: "amber",
    patterns: [/\b(?:scholarship|lottery|lucky draw|you (?:have )?won|prize money|kbc)\b/i, deva("(?:छात्रवृत्ति|लॉटरी|इनाम)")],
  },

  // Banking and UPI
  {
    id: "kyc-threat",
    category: "banking",
    title: "KYC update or account suspension warning",
    detail: "Banks do not suspend accounts through forwarded messages. Open your bank's own app instead of any link.",
    tone: "red",
    patterns: [
      /\b(?:kyc|pan|aadhaar)\b.{0,40}\b(?:update|expire\w*|pending|verify|link)\b/i,
      /\b(?:account|a\/c|card)\b.{0,30}\b(?:suspend\w*|block\w*|deactivat\w*|band ho)\b/i,
      deva("केवाईसी|(?:खाता|अकाउंट) .{0,20}(?:बंद|ब्लॉक)"),
    ],
  },
  {
    id: "upi-collect",
    category: "banking",
    title: "Asks you to approve a UPI request or enter your PIN to receive money",
    detail: "You never enter your UPI PIN to receive money. Entering it always sends money out.",
    tone: "red",
    patterns: [/\b(?:enter|daal\w*)\b.{0,20}\bpin\b.{0,30}\b(?:receive|get|credit|refund)\b/i, /\b(?:collect|payment) request\b/i],
  },

  // Jobs
  {
    id: "job-guarantee",
    category: "job",
    title: "Guaranteed job or easy daily earnings",
    detail: "Offers of easy money for liking videos, reviews or 'part-time tasks' usually end with a demand to deposit money.",
    tone: "amber",
    patterns: [
      /\b(?:work from home|part[- ]time (?:job|work)|daily (?:income|earning|payment)|earn)\b.{0,40}(?:₹|rs\.?|rupees)\s?\d/i,
      /\b(?:guaranteed|100%)\s+(?:job|placement|income)\b/i,
      /\b(?:like|rate|review)\s+(?:videos|youtube|products|hotels)\b.{0,30}\b(?:earn|paid|pay)\b/i,
      deva("घर (?:बैठे|से) .{0,20}(?:कमाई|कमाएं|काम)"),
    ],
  },
  {
    id: "job-fee",
    category: "job",
    title: "Asks for a fee to get a job",
    detail: "Genuine employers never charge registration, training or security fees.",
    tone: "red",
    patterns: [/\b(?:registration|joining|training|security|processing|document(?:ation)?) (?:fee|charges?|deposit)\b/i, deva("(?:रजिस्ट्रेशन|जॉइनिंग) (?:फीस|शुल्क)")],
  },

  // Social engineering
  {
    id: "forward-pressure",
    category: "social-engineering",
    title: "Pressure to forward the message",
    detail: "'Forward to 10 groups' is how false messages spread. Not forwarding is always safe.",
    tone: "amber",
    patterns: [
      /\b(?:forward|share|send)\b.{0,25}\b(?:to (?:all|every|\d+|ten|five)|maximum|as many|groups|everyone)\b/i,
      /\b(?:aage bhej\w*|sabko bhej\w*|forward kar\w*)\b/i,
      deva("(?:आगे|सबको|सभी को) (?:भेज|फॉरवर्ड)[\\p{L}\\p{M}]*"),
    ],
  },
  {
    id: "donation",
    category: "social-engineering",
    title: "Urgent request for donations or help with money",
    detail: "Donate only through organisations you can verify yourself, never to a number in a forward.",
    tone: "amber",
    patterns: [/\b(?:donate|donation|help (?:this|the) (?:child|family|patient))\b.{0,40}\b(?:upi|gpay|phonepe|paytm|number|account)\b/i],
  },

  // Viral claims
  {
    id: "health-claim",
    category: "viral-claim",
    title: "Unverified health or cure claim",
    detail: "Miracle cures and 'doctors don't want you to know' claims spread fast. Check with a doctor or an official health source.",
    tone: "amber",
    patterns: [/\b(?:cures?|kills?|prevents?) (?:cancer|diabetes|covid|corona|virus|dengue)\b|\bdoctors (?:don'?t|won'?t) (?:want|tell)\b|\b(?:miracle|100%) (?:cure|remedy)\b/i],
  },
  {
    id: "official-announcement",
    category: "viral-claim",
    title: "Claims to be an official announcement",
    detail: "Real announcements appear on official .gov.in sites and trusted news, not only in forwards.",
    tone: "amber",
    patterns: [
      /\b(?:breaking|urgent|official) (?:news|notice|announcement|alert)\b|\b(?:government|rbi|police) has (?:announced|declared|ordered)\b/i,
      /\b(?:from tomorrow|from today|with immediate effect)\b.{0,40}\b(?:banned|closed|compulsory|mandatory|fine)\b/i,
    ],
  },

  // Payment screenshots
  {
    id: "payment-receipt",
    category: "payment-proof",
    title: "Looks like a payment receipt",
    detail: "A screenshot does not prove money was paid: they are easy to fake or edit. Check the payment inside your own bank or UPI app.",
    tone: "amber",
    patterns: [/\b(?:payment|transaction|transfer) (?:successful|completed|done|received)\b|\butr\b|\btransaction id\b|\bpaid to\b|\bupi ref/i, deva("भुगतान (?:सफल|हो गया)")],
  },
];

export type RuleHit = { rule: MessageRule; quote: string };

/** Each rule at most once, with the exact words that matched. Negated phrases are skipped. */
export function findMessageRules(text: string): RuleHit[] {
  const scan = text.replace(/[‘’]/g, "'");
  const hits: RuleHit[] = [];
  for (const rule of MESSAGE_RULES) {
    for (const p of rule.patterns) {
      const m = firstIntentMatch(p, scan, "PAYMENT");
      if (m) {
        hits.push({ rule, quote: text.slice(m.index, m.index + m[0].length).trim() });
        break;
      }
    }
  }
  return hits;
}
