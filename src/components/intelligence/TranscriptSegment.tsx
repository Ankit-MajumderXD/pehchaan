import type { Indicator } from "@/types/analysis";
import { formatClock } from "@/lib/intelligence/timeline";
import { HighlightedText } from "@/components/call/HighlightedText";

export type SegmentView = {
  id: string;
  text: string;
  state?: "partial" | "committed";
  /** Position in the media, when the provider gave one. */
  startMs?: number;
  /** Arrival time since the session started. */
  receivedAtMs: number;
};

/** One line of transcript with its time and the warning phrases marked. Text is rendered as text, never as HTML. */
export function TranscriptSegment({ segment, indicators, showTime }: { segment: SegmentView; indicators: readonly Indicator[]; showTime: boolean }) {
  const partial = segment.state === "partial";
  const time = segment.startMs ?? segment.receivedAtMs;
  return (
    <p data-segment={segment.id} data-state={segment.state ?? "committed"} className={`mt-2.5 flex gap-3 first:mt-0 ${partial ? "text-olive-soft" : "animate-fade"}`}>
      {showTime && (
        <span
          className="mt-[0.35em] w-11 shrink-0 font-mono text-[14px] tabular-nums text-olive-mute"
          title={segment.startMs !== undefined ? "Time in the recording" : "When this was heard"}
        >
          {formatClock(time)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <HighlightedText text={segment.text} indicators={indicators} />
        {partial && <span className="sr-only"> (still being heard)</span>}
      </span>
    </p>
  );
}
