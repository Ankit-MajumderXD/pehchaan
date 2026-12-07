// Image Trust Check: turns the words in a picture plus its file details into one of three outcomes.
// Words are scored by the shared rules engine (score.ts). Metadata alone can never produce "High concern",
// and nothing here claims a picture is genuine or fake.

import type { RiskResult, Stage } from "../../types/analysis.ts";
import { BASE_LIMITATION, STAGE_WEIGHTS, scoreText } from "../rules/score.ts";
import { STAGE_LABELS } from "../call/labels.ts";
import { editingSoftware, type ImageMetadata } from "./metadata.ts";

export type ImageOutcome = "NO_STRONG_SIGNS" | "NEEDS_VERIFICATION" | "HIGH_CONCERN";
export type ReasonTone = "red" | "amber" | "neutral";
export type TextSource = "none" | "typed" | "browser";

export type ImageReason = {
  id: string;
  kind: "words" | "picture-scam" | "file";
  title: string;
  detail: string;
  quotes: string[];
  tone: ReasonTone;
};

export type ImageAssessment = {
  outcome: ImageOutcome;
  reasons: ImageReason[];
  textResult: RiskResult | null;
  guidance: string[];
  limitations: string[];
};

export const OUTCOME_COPY: Record<ImageOutcome, { title: string; sentence: string }> = {
  NO_STRONG_SIGNS: {
    title: "No strong warning signs",
    sentence: "We did not find common scam signs. That does not prove the picture is genuine.",
  },
  NEEDS_VERIFICATION: {
    title: "Needs verification",
    sentence: "Something here needs checking. Confirm it another way before you act.",
  },
  HIGH_CONCERN: {
    title: "High concern",
    sentence: "This shows signs common in scams. Do not pay, scan or share anything because of it.",
  },
};

/** Scam tricks that are typical of pictures and screenshots, beyond the shared call/message rules. */
type PictureTerm = { id: string; title: string; detail: string; tone: ReasonTone; patterns: RegExp[] };

export const PICTURE_TERMS: readonly PictureTerm[] = [
  {
    id: "qr-receive",
    title: "Scan a QR code to receive money",
    detail: "You never need to scan a QR code or enter your PIN to receive money. Scanning sends money out of your account.",
    tone: "red",
    patterns: [
      /\bscan\b.{0,40}\b(receive|get|claim|credit)\b/iu,
      /\b(receive|get|claim)\b.{0,30}\b(money|payment|amount|refund|cashback)\b.{0,30}\b(scan|qr)\b/iu,
      /\bscan\b.{0,30}\b(paise|payment|refund)\b.{0,20}\b(milenge|milega|aa jayenge|receive)\b/iu,
      /(स्कैन|scan).{0,30}(पैसे|रुपये|पेमेंट).{0,20}(मिलेंगे|मिलेगा|आ जाएंगे)/u,
    ],
  },
  {
    id: "prize",
    title: "Prize, lottery or lucky draw",
    detail: "Real prizes never ask you to pay first. Lottery and lucky-draw messages are a common scam.",
    tone: "amber",
    patterns: [
      /\b(lottery|lucky draw|jackpot|kbc|kaun banega crorepati)\b/iu,
      /\byou (have )?won\b/iu,
      /\b(prize|inaam|inam)\b/iu,
      /(लॉटरी|इनाम|लकी ड्रॉ|आपने जीत)/u,
    ],
  },
  {
    id: "fee",
    title: "A fee to release money",
    detail: "Asking for a small fee to release a prize, refund, loan or parcel is a classic scam.",
    tone: "amber",
    patterns: [
      /\b(processing|registration|release|clearance|transfer|delivery|gst|tax)\s+(fee|fees|charge|charges)\b/iu,
      /\b(small|nominal|refundable)\s+(fee|fees|amount|charge)\b/iu,
      /\bfees?\s+(bharo|bhariye|jama karo|pay karo)\b/iu,
      /(शुल्क|फीस)\s*(जमा|भरें|भरो)/u,
    ],
  },
  {
    id: "disconnect",
    title: "Threat to cut your electricity, SIM or connection",
    detail: "Electricity boards and telecom companies do not ask you to call a personal number or pay on WhatsApp.",
    tone: "amber",
    patterns: [
      /\b(electricity|power|bijli|sim|connection|gas)\b.{0,40}\b(disconnect\w*|cut|kat jayegi|band ho jayegi|blocked|deactivat\w*)\b/iu,
      /(बिजली|सिम|कनेक्शन).{0,30}(कट|बंद)/u,
    ],
  },
  {
    id: "link",
    title: "Asks you to tap a link",
    detail: "Links in scam pictures lead to fake pages that steal bank details. Open the official app or website yourself.",
    tone: "amber",
    patterns: [/\b(click|tap|open)\b.{0,20}\blink\b/iu, /\blink\b.{0,15}\b(par|pe|pr)\s+(click|tap)/iu, /(लिंक).{0,15}(क्लिक|दबाएं)/u],
  },
];

export const BASE_GUIDANCE: readonly string[] = [
  "Do not pay, scan a QR code or share an OTP because of a picture.",
  "Call the person or company on a number you already have, not a number shown in the picture.",
  "Check official notices on the official website or app, which you open yourself.",
  "If it claims to be from family and asks for money, ask for their Pehchaan code.",
  "Lost money already? Call 1930 straight away.",
];

export const IMAGE_LIMITATIONS = {
  noForensics: "This check cannot tell whether a picture is real, edited or made by AI.",
  metadata: "Picture details (metadata) are easy to remove or change, so they prove nothing on their own.",
  noOcr: "Words in the picture are not read automatically in this browser. Only the words you type are checked.",
  browserOcr: "Words were read automatically on this device and may contain mistakes. Check them against the picture.",
  noText: "No words were checked. Type the main words from the picture for a fuller check.",
} as const;

function toneForStage(stage: Stage): ReasonTone {
  const w = STAGE_WEIGHTS[stage];
  if (w >= 25) return "red";
  if (w >= 15) return "amber";
  return "neutral";
}

function firstMatch(text: string, patterns: readonly RegExp[]): string | null {
  for (const p of patterns) {
    const m = p.exec(text);
    if (m) return m[0];
  }
  return null;
}

export function findPictureTerms(text: string): ImageReason[] {
  const out: ImageReason[] = [];
  for (const term of PICTURE_TERMS) {
    const quote = firstMatch(text, term.patterns);
    if (quote) out.push({ id: term.id, kind: "picture-scam", title: term.title, detail: term.detail, quotes: [quote.trim()], tone: term.tone });
  }
  return out;
}

export type AssessInput = { text: string; textSource: TextSource; metadata: ImageMetadata | null };

export function assessImage({ text, textSource, metadata }: AssessInput): ImageAssessment {
  const words = text.trim();
  const textResult = words ? scoreText(words) : null;
  const reasons: ImageReason[] = [];

  if (textResult) {
    for (const stage of textResult.stages) {
      const items = textResult.indicators.filter((i) => i.stage === stage);
      reasons.push({
        id: `stage-${stage}`,
        kind: "words",
        title: STAGE_LABELS[stage],
        detail: items[0]?.explanation ?? "",
        quotes: [...new Set(items.map((i) => i.quote))].slice(0, 3),
        tone: toneForStage(stage),
      });
    }
  }
  const pictureTerms = words ? findPictureTerms(words) : [];
  reasons.push(...pictureTerms);

  const editor = metadata ? editingSoftware(metadata) : undefined;
  if (editor) {
    reasons.push({
      id: "edited",
      kind: "file",
      title: `Saved by an editing app (${editor})`,
      detail: "Editing is common and does not prove a picture is fake. But be careful with any prices, amounts or official-looking notices in it.",
      quotes: [],
      tone: "amber",
    });
  }
  if (metadata && !metadata.hasExif) {
    reasons.push({
      id: "no-exif",
      kind: "file",
      title: "No camera details in the file",
      detail: "This is normal for screenshots and pictures sent on WhatsApp. It is not a warning sign by itself.",
      quotes: [],
      tone: "neutral",
    });
  }
  if (metadata?.hasLocation) {
    reasons.push({
      id: "location",
      kind: "file",
      title: "The file contains location data (not shown)",
      detail: "We did not read or show it. If you forward the original file, others may see where it was taken.",
      quotes: [],
      tone: "neutral",
    });
  }

  const outcome = classify(textResult, pictureTerms, Boolean(editor));

  const limitations: string[] = [IMAGE_LIMITATIONS.noForensics, IMAGE_LIMITATIONS.metadata];
  if (textSource === "browser") limitations.push(IMAGE_LIMITATIONS.browserOcr);
  else limitations.push(IMAGE_LIMITATIONS.noOcr);
  if (!words) limitations.push(IMAGE_LIMITATIONS.noText);
  limitations.push(BASE_LIMITATION);

  const order: Record<ReasonTone, number> = { red: 0, amber: 1, neutral: 2 };
  reasons.sort((a, b) => order[a.tone] - order[b.tone]);

  return { outcome, reasons, textResult, guidance: [...BASE_GUIDANCE], limitations };
}

/** Words decide High concern. File details (metadata) can at most ask for verification. */
export function classify(textResult: RiskResult | null, pictureTerms: readonly ImageReason[], edited: boolean): ImageOutcome {
  const level = textResult?.riskLevel;
  const ids = new Set(pictureTerms.map((t) => t.id));
  if (level === "HIGH" || level === "CRITICAL") return "HIGH_CONCERN";
  // A picture that asks for money, OTP or PIN and also applies pressure is the classic scam screenshot.
  if (textResult && textResult.stages.includes("PAYMENT") && textResult.stages.length >= 2) return "HIGH_CONCERN";
  if (ids.has("qr-receive") || (ids.has("prize") && ids.has("fee"))) return "HIGH_CONCERN";
  if (level === "MEDIUM" || pictureTerms.length > 0 || edited) return "NEEDS_VERIFICATION";
  return "NO_STRONG_SIGNS";
}

/** Simulated screenshot text for the demo. Synthetic: no real person, bank or number. */
export const SAMPLE_PICTURE_TEXT =
  "Dear customer, your SBI KYC has expired and your account will be blocked today. Update KYC immediately: click the link below. Do not share this message with anyone. Call +91 98XXX XXX10";
