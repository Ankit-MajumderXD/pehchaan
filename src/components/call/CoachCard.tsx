"use client";

import { useSyncExternalStore } from "react";
import type { RiskLevel, RiskResult, Stage } from "@/types/analysis";
import { FLAG_COPY, LEVEL_COPY, STAGE_LABELS } from "@/lib/call/labels";
import { stageTone } from "@/lib/call/highlight";
import { canSpeak, speak } from "@/lib/speech";
import { AlertTriangle, Info, ShieldCheck, Volume } from "@/components/icons";

// Calm safety feedback. Shows the level in words and the exact words that triggered it, never a number.
// Colour is never the only signal: every level has its own label and icon.

const LEVEL_STYLE: Record<RiskLevel, { card: string; accent: string; chip: string }> = {
  LOW: { card: "bg-paper border border-line", accent: "text-sage-ink", chip: "bg-sage-50 text-sage-ink" },
  MEDIUM: { card: "bg-peach-50", accent: "text-peach-700", chip: "bg-paper text-peach-700" },
  HIGH: { card: "bg-peach-100", accent: "text-peach-700", chip: "bg-paper text-peach-700" },
  CRITICAL: { card: "bg-terra-50", accent: "text-terra-ink", chip: "bg-paper text-terra-ink" },
};

const LEVELS: RiskLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

const SIGN_STYLE = {
  strong: "border-terracotta",
  medium: "border-peach-400",
  light: "border-sage-300",
} as const;

const noopSubscribe = () => () => {};

export function CoachCard({ result }: { result: RiskResult }) {
  const speechSupported = useSyncExternalStore(noopSubscribe, canSpeak, () => false);
  const level = result.riskLevel;
  const copy = LEVEL_COPY[level];
  const style = LEVEL_STYLE[level];
  const flagLines = result.flags.map((f) => FLAG_COPY[f]);
  const byStage = (stage: Stage) => result.indicators.filter((i) => i.stage === stage);
  const levelIndex = LEVELS.indexOf(level);
  const Icon = level === "LOW" ? ShieldCheck : level === "MEDIUM" ? Info : AlertTriangle;

  return (
    <div className="space-y-4">
      <section
        data-testid="coach-card"
        data-level={level}
        className={`animate-rise rounded-[28px] p-6 sm:p-8 ${style.card}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[16px] font-semibold ${style.chip}`}>
            <Icon size={18} />
            {copy.level} concern
          </p>
          {/* Level shown as filled steps plus the words above: never a bare score. */}
          <span aria-hidden="true" className="flex gap-1.5">
            {LEVELS.map((l, i) => (
              <span key={l} className={`h-2 w-6 rounded-full ${i <= levelIndex ? "bg-current" : "bg-olive/10"} ${style.accent}`} />
            ))}
          </span>
        </div>

        <p aria-live="polite" data-testid="coach-note" className={`mt-4 text-balance text-[24px] font-semibold leading-snug sm:text-[26px] ${style.accent}`}>
          {copy.note}
        </p>

        <div className="mt-5 rounded-2xl bg-paper/70 p-5">
          <p className="text-[15px] font-semibold uppercase tracking-[0.1em] text-olive-soft">What to do now</p>
          <p data-testid="coach-action" className="mt-1.5 text-balance text-[23px] font-semibold leading-snug text-olive">
            {result.coachAction}
          </p>
        </div>

        {flagLines.map((line) => (
          <p key={line} className="mt-3 rounded-2xl bg-paper/70 p-5 text-[20px] leading-relaxed text-olive">
            {line}
          </p>
        ))}

        {speechSupported && (
          <button
            type="button"
            onClick={() => speak([copy.note, result.coachAction, ...flagLines].join(" "))}
            className="btn btn-ghost mt-3 w-auto px-4 text-[18px] text-olive"
          >
            <Volume size={20} />
            Read advice aloud
          </button>
        )}
      </section>

      {result.stages.length > 0 && (
        <section aria-labelledby="signs-title" className="surface p-6 sm:p-7">
          <h2 id="signs-title" className="flex items-baseline justify-between gap-3 text-[21px] font-semibold">
            Why I&apos;m concerned
            <span className="text-[16px] font-medium text-olive-soft">
              {result.stages.length} sign{result.stages.length === 1 ? "" : "s"}
            </span>
          </h2>
          <ul className="mt-4 space-y-3" data-testid="warning-signs">
            {result.stages.map((stage) => (
              <li key={stage} data-stage={stage} className={`border-l-[3px] py-1 pl-4 ${SIGN_STYLE[stageTone(stage)]}`}>
                <p className="text-[20px] font-semibold text-olive">{STAGE_LABELS[stage]}</p>
                <p className="mt-0.5 text-[18px] leading-relaxed text-olive-soft">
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
