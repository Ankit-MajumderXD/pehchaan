import type { TimelineEvent } from "@/lib/intelligence/timeline";
import { formatClock } from "@/lib/intelligence/timeline";
import { stageTone } from "@/lib/call/highlight";
import { EvidenceExplanation } from "./EvidenceExplanation";

const DOT = { strong: "bg-terracotta", medium: "bg-peach-400", light: "bg-sage-300" } as const;

/** Warning signs in the order they appeared. Each one opens to show the evidence and why it matters. */
export function DetectionTimeline({ events, title = "What I noticed, in order" }: { events: readonly TimelineEvent[]; title?: string }) {
  if (events.length === 0) return null;
  return (
    <section aria-labelledby="timeline-title" className="surface p-6 sm:p-7">
      <h2 id="timeline-title" className="text-[21px] font-semibold">
        {title}
      </h2>
      <ol data-testid="detection-timeline" className="mt-4 space-y-1">
        {events.map((e) => (
          <li key={e.key} data-stage={e.stage}>
            <details className="group rounded-2xl px-3 py-1 open:bg-cream">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 text-[18px] text-olive [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[stageTone(e.stage)]}`} />
                <span className="w-12 shrink-0 font-mono text-[15px] tabular-nums text-olive-soft">{formatClock(e.atMs)}</span>
                <span className="flex-1 font-medium">{e.headline}</span>
                <span aria-hidden="true" className="text-[15px] text-sage-ink group-open:hidden">Why?</span>
              </summary>
              <div className="pb-3 pl-[4.4rem]">
                <EvidenceExplanation event={e} />
              </div>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
