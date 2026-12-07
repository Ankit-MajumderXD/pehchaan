import type { Indicator } from "@/types/analysis";
import { highlightSegments, stageTone } from "@/lib/call/highlight";
import { STAGE_LABELS } from "@/lib/call/labels";

const MARK_STYLE = {
  strong: "bg-terra-50 decoration-terracotta",
  medium: "bg-peach-100/80 decoration-peach-700",
  light: "bg-sage-50 decoration-sage-700",
} as const;

/** Shows text with the scam phrases marked. Each mark names its warning sign for screen readers. */
export function HighlightedText({ text, indicators }: { text: string; indicators: readonly Indicator[] }) {
  return (
    <>
      {highlightSegments(text, indicators).map((seg, i) =>
        seg.stage ? (
          <mark
            key={i}
            data-stage={seg.stage}
            title={STAGE_LABELS[seg.stage]}
            className={`rounded-md px-1 py-0.5 font-medium text-olive underline decoration-2 underline-offset-[5px] [box-decoration-break:clone] ${MARK_STYLE[stageTone(seg.stage)]}`}
          >
            {seg.text}
            <span className="sr-only"> (warning sign: {STAGE_LABELS[seg.stage]})</span>
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        ),
      )}
    </>
  );
}
