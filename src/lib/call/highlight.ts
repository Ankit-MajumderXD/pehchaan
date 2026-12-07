// Split text into plain and highlighted parts, using the quotes the scoring engine found.

import type { Indicator, Stage } from "../../types/analysis.ts";
import { STAGE_WEIGHTS } from "../rules/score.ts";

export type Segment = { text: string; stage: Stage | null };

type Range = { start: number; end: number; stage: Stage };

/** Every case-insensitive occurrence of each quote. Curly apostrophes match straight ones. */
function findRanges(text: string, indicators: readonly Indicator[]): Range[] {
  const hay = text.replace(/[‘’]/g, "'").toLowerCase();
  const ranges: Range[] = [];
  for (const { quote, stage } of indicators) {
    const needle = quote.replace(/[‘’]/g, "'").toLowerCase();
    if (!needle.trim()) continue;
    let from = 0;
    while (from <= hay.length) {
      const at = hay.indexOf(needle, from);
      if (at === -1) break;
      ranges.push({ start: at, end: at + needle.length, stage });
      from = at + needle.length;
    }
  }
  return ranges;
}

/** Overlapping ranges are joined; the joined range takes the highest-weight stage. */
function mergeRanges(ranges: Range[]): Range[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Range[] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r.start < last.end) {
      last.end = Math.max(last.end, r.end);
      if (STAGE_WEIGHTS[r.stage] > STAGE_WEIGHTS[last.stage]) last.stage = r.stage;
    } else {
      out.push({ ...r });
    }
  }
  return out;
}

/** Segments cover the whole text in order; joining their text gives back the input exactly. */
export function highlightSegments(text: string, indicators: readonly Indicator[]): Segment[] {
  const segments: Segment[] = [];
  let pos = 0;
  for (const r of mergeRanges(findRanges(text, indicators))) {
    if (r.start > pos) segments.push({ text: text.slice(pos, r.start), stage: null });
    segments.push({ text: text.slice(r.start, r.end), stage: r.stage });
    pos = r.end;
  }
  if (pos < text.length) segments.push({ text: text.slice(pos), stage: null });
  return segments;
}

/** Stronger warning signs get a warmer colour in the UI (always alongside a text label). */
export function stageTone(stage: Stage): "strong" | "medium" | "light" {
  const w = STAGE_WEIGHTS[stage];
  return w >= 25 ? "strong" : w >= 15 ? "medium" : "light";
}
