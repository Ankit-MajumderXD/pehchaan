// Cleaning and judging text read from pictures (OCR). The text is data: it is only ever displayed as
// plain text and matched against patterns, never run or rendered as HTML.

export const OCR_TEXT_MAX = 4000;

/** Tidy OCR output: normalise spaces, drop lines that are just symbols, cap the length. */
export function cleanOcrText(raw: string): string {
  return raw
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/[\t ]+/g, " ").trim())
    .filter((l) => l.length > 0 && /[\p{L}\p{N}]{2,}/u.test(l))
    .join("\n")
    .slice(0, OCR_TEXT_MAX);
}

/**
 * Whether the reader probably did a poor job, so the person should type the words instead.
 * confidence is the OCR engine's own 0–100 figure when it gives one; it is not shown as a score.
 */
export function isPoorOcr(text: string, confidence?: number): boolean {
  const letters = (text.match(/[\p{L}]/gu) ?? []).length;
  if (letters < 12) return true;
  if (confidence !== undefined && confidence < 45) return true;
  const words = text.split(/\s+/).filter(Boolean);
  const junk = words.filter((w) => !/[\p{L}]{2,}/u.test(w)).length;
  return words.length > 0 && junk / words.length > 0.5;
}

/** Tesseract language codes for the languages Pehchaan supports. */
export const OCR_LANGS = "eng+hin";
