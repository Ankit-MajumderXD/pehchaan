"use client";

import { useMemo } from "react";
import { scoreText } from "@/lib/rules/score";
import { buildTimeline, currentAlert, type EvidenceSource } from "@/lib/intelligence/timeline";
import { CoachCard } from "@/components/call/CoachCard";
import { SafetyAlert } from "@/components/intelligence/SafetyAlert";
import { DetectionTimeline } from "@/components/intelligence/DetectionTimeline";
import { ResourceList } from "@/components/intelligence/ResourceList";
import { Info } from "@/components/icons";

/** Risk from speech and on-screen text, through the one scoring engine, plus an honest scope note. */
export function MediaResults({ sources, heardSpeech, live = false }: { sources: readonly EvidenceSource[]; heardSpeech: boolean; live?: boolean }) {
  const text = useMemo(() => sources.map((s) => s.text).join("\n"), [sources]);
  const result = useMemo(() => scoreText(text), [text]);
  const timeline = useMemo(() => buildTimeline(sources), [sources]);
  const alert = text.trim() ? currentAlert(result, text) : null;

  return (
    <div className="space-y-6" data-testid="media-results" data-level={text.trim() ? result.riskLevel : "NONE"}>
      {alert && <SafetyAlert alert={alert} />}
      {text.trim() ? (
        <>
          <CoachCard result={result} />
          <DetectionTimeline events={timeline} title={live ? "What the camera picked up, in order" : "Timeline"} />
        </>
      ) : (
        <p role="status" className="surface-quiet p-5 text-[18px] text-olive-soft">
          {heardSpeech ? "No warning signs were found in what was said." : "No readable words were found yet."} That does not prove the content is genuine.
        </p>
      )}
      <p className="surface-quiet flex items-start gap-3 p-5 text-[16px] leading-relaxed text-olive-soft">
        <Info size={18} className="mt-0.5 shrink-0 text-sage-700" />
        <span>
          This checks the words that were said or shown for scam tactics. It is not video authenticity verification: it cannot tell
          whether a face or voice is real, edited or AI-generated, and it does not recognise people.
        </span>
      </p>
      {text.trim() && result.riskLevel !== "LOW" && <ResourceList ids={["helpline-1930", "ncrp", "chakshu"]} />}
    </div>
  );
}
