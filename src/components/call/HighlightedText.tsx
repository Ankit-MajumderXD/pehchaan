import type { Indicator, Stage } from "@/types/analysis";
import { highlightSegments } from "@/lib/call/highlight";
import { STAGE_LABELS } from "@/lib/call/labels";
import { STAGE_WEIGHTS } from "@/lib/rules/score";

function markClass(stage: Stage): string {
  const w = STAGE_WEIGHTS[stage];
  if (w >= 25) return "bg-red-500/25 text-red-50 decoration-red-400 shadow-[inset_0_0_0_1px_rgb(248_113_113/0.45)]";
  if (w >= 15) return "bg-amber-400/20 text-amber-50 decoration-amber-400 shadow-[inset_0_0_0_1px_rgb(251_191_36/0.4)]";
  return "bg-blue-500/20 text-blue-50 decoration-blue-400 shadow-[inset_0_0_0_1px_rgb(96_165_250/0.4)]";
}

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
            className={`rounded-md px-1 py-0.5 font-semibold underline decoration-2 underline-offset-[5px] [box-decoration-break:clone] ${markClass(seg.stage)}`}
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
