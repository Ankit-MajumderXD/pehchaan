import type { TimelineEvent } from "@/lib/intelligence/timeline";
import { formatClock } from "@/lib/intelligence/timeline";

const ORIGIN = { speech: "said", screen: "shown on screen", message: "written" } as const;

/** Why one warning sign matters, with the exact words that triggered it. */
export function EvidenceExplanation({ event }: { event: TimelineEvent }) {
  const verb = ORIGIN[event.origin ?? "speech"];
  return (
    <div className="space-y-2 text-[17px] leading-relaxed text-olive-soft">
      <p>
        <span className="font-semibold text-olive">Words {verb}:</span> “{event.quote}”
      </p>
      <p>{event.explanation}</p>
      <p className="text-[15px]">
        {event.timeKind === "media"
          ? `At ${formatClock(event.atMs)} in the recording.`
          : `Noticed ${formatClock(event.atMs)} after checking started.`}
        {event.partial && " Still being heard: the words may change."}
      </p>
    </div>
  );
}
