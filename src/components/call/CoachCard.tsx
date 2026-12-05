"use client";

import { useSyncExternalStore } from "react";
import type { RiskLevel, RiskResult, Stage } from "@/types/analysis";
import { FLAG_COPY, LEVEL_COPY, STAGE_LABELS } from "@/lib/call/labels";
import { STAGE_WEIGHTS } from "@/lib/rules/score";
import { canSpeak, speak } from "@/lib/speech";
import { AlertTriangle, Info, ShieldCheck, Volume } from "@/components/icons";

const LEVEL_STYLES: Record<RiskLevel, string> = {
  LOW: "border border-line-strong bg-gradient-to-b from-slate-800/90 to-slate-900/90 text-white",
  MEDIUM: "bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-[0_24px_60px_-30px_rgb(251_191_36/0.8)]",
  HIGH: "bg-gradient-to-br from-orange-400 to-orange-600 text-slate-950 shadow-[0_24px_60px_-28px_rgb(249_115_22/0.85)]",
  CRITICAL:
    "bg-gradient-to-br from-red-500 to-red-700 text-white ring-1 ring-red-300/40 shadow-[0_24px_70px_-25px_rgb(239_68_68/0.9)]",
};

const LEVELS: RiskLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

function stageAccent(stage: Stage): string {
  const w = STAGE_WEIGHTS[stage];
  if (w >= 25) return "border-red-400 bg-red-500/[0.07]";
  if (w >= 15) return "border-amber-400 bg-amber-400/[0.06]";
  return "border-blue-400 bg-blue-500/[0.06]";
}

const noopSubscribe = () => () => {};

type Props = {
  result: RiskResult;
  /** True when there are no words yet: show a waiting message instead of a verdict. */
  waiting: boolean;
  waitingText: string;
};

export function CoachCard({ result, waiting, waitingText }: Props) {
  const speechSupported = useSyncExternalStore(noopSubscribe, canSpeak, () => false);

  if (waiting) {
    return (
      <section
        data-testid="coach-card"
        data-level="WAITING"
        className="surface-quiet flex items-center gap-4 border-dashed p-6"
      >
        <span className="icon-tile">
          <ShieldCheck size={22} />
        </span>
        <p className="text-[22px] leading-relaxed text-slate-300">{waitingText}</p>
      </section>
    );
  }

  const level = result.riskLevel;
  const copy = LEVEL_COPY[level];
  const flagLines = result.flags.map((f) => FLAG_COPY[f]);
  const byStage = (stage: Stage) => result.indicators.filter((i) => i.stage === stage);
  const levelIndex = LEVELS.indexOf(level);
  const Icon = level === "LOW" ? Info : AlertTriangle;

  return (
    <div className="space-y-4">
      <section
        data-testid="coach-card"
        data-level={level}
        className={`animate-rise relative overflow-hidden rounded-[28px] p-6 sm:p-8 ${LEVEL_STYLES[level]} ${
          level === "CRITICAL" ? "motion-safe:animate-ring-pulse" : ""
        }`}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-white/15 blur-3xl" />
        <div className="relative flex items-center justify-between gap-3">
          <p aria-live="polite" className="flex items-center gap-2.5 text-[20px] font-extrabold uppercase tracking-[0.08em]">
            <Icon size={26} strokeWidth={2.4} className="shrink-0" />
            {copy.title}
          </p>
        </div>
        {/* Level meter: shows the level only, never a number. */}
        <div className="relative mt-4 flex gap-1.5" aria-hidden="true">
          {LEVELS.map((l, i) => (
            <span
              key={l}
              className={`h-1.5 flex-1 rounded-full ${i <= levelIndex ? (level === "LOW" ? "bg-slate-300" : "bg-current") : level === "LOW" ? "bg-white/10" : "bg-black/15"}`}
            />
          ))}
        </div>
        <p data-testid="coach-action" className="relative mt-5 text-balance text-[28px] font-bold leading-snug tracking-tight sm:text-[32px]">
          {result.coachAction}
        </p>
        {flagLines.map((line) => (
          <p key={line} className="relative mt-4 rounded-2xl bg-black/15 p-4 text-[20px] font-semibold leading-relaxed">
            {line}
          </p>
        ))}
        {speechSupported && (
          <button
            type="button"
            onClick={() => speak([copy.title, result.coachAction, ...flagLines].join(". "))}
            className="relative mt-5 inline-flex min-h-16 items-center gap-2 rounded-2xl border border-current/40 bg-black/10 px-5 text-[20px] font-semibold transition hover:bg-black/20"
          >
            <Volume size={22} />
            Read advice aloud
          </button>
        )}
      </section>

      {result.stages.length > 0 && (
        <section aria-labelledby="signs-title" className="surface p-6 sm:p-7">
          <h2 id="signs-title" className="flex items-baseline justify-between gap-3 text-2xl font-bold">
            Warning signs heard
            <span className="rounded-full border border-line-strong px-3 py-0.5 text-base font-bold text-slate-300">
              {result.stages.length}
            </span>
          </h2>
          <ul className="mt-5 space-y-3" data-testid="warning-signs">
            {result.stages.map((stage) => (
              <li key={stage} data-stage={stage} className={`rounded-2xl border-l-4 py-3 pl-4 pr-3 ${stageAccent(stage)}`}>
                <p className="text-[21px] font-semibold text-white">{STAGE_LABELS[stage]}</p>
                <p className="mt-1 text-lg text-slate-300">
                  They said:{" "}
                  {byStage(stage)
                    .map((i) => `“${i.quote}”`)
                    .join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
