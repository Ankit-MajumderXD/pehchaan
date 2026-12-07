// Turns a stream of partial and committed segments into a clean transcript.
// A partial is replaced in place; when it is committed it keeps its id, so anything keyed by
// the id (highlights, alerts, timeline events) is updated instead of duplicated.

import type { TranscriptSegment } from "./types.ts";

export type TranscriptState = {
  committed: TranscriptSegment[];
  partial: TranscriptSegment | null;
};

export const EMPTY_TRANSCRIPT: TranscriptState = { committed: [], partial: null };

/** Only the most recent segments are kept, so memory stays small on long calls. */
export const MAX_SEGMENTS = 60;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function applySegment(state: TranscriptState, segment: TranscriptSegment): TranscriptState {
  const text = segment.text.trim();

  if (segment.state === "partial") {
    if (!text) return state.partial ? { ...state, partial: null } : state;
    return { ...state, partial: { ...segment, text } };
  }

  // Committed.
  const partial = state.partial && state.partial.id === segment.id ? null : state.partial;
  if (!text) return { ...state, partial };
  // A committed id seen before replaces that segment (providers may re-send a final).
  const at = state.committed.findIndex((s) => s.id === segment.id);
  if (at !== -1) {
    const committed = state.committed.slice();
    committed[at] = { ...segment, text };
    return { committed, partial };
  }
  // The same words committed twice in a row (for example after Stop) are kept once.
  const last = state.committed[state.committed.length - 1];
  if (last && same(last.text, text)) return { ...state, partial };
  return { committed: [...state.committed, { ...segment, text }].slice(-MAX_SEGMENTS), partial };
}

/** Commit whatever partial text is on screen (used when the person stops listening). */
export function commitPartial(state: TranscriptState): TranscriptState {
  if (!state.partial) return state;
  return applySegment(state, { ...state.partial, state: "committed" });
}

export function allSegments(state: TranscriptState): TranscriptSegment[] {
  return state.partial ? [...state.committed, state.partial] : state.committed;
}

export function transcriptText(state: TranscriptState, includePartial = true): string {
  return (includePartial ? allSegments(state) : state.committed).map((s) => s.text).join("\n");
}
