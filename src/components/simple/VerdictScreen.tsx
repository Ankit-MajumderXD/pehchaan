import type { Ref } from "react";
import { VERDICT_COPY, type Verdict } from "@/lib/simple/verdict";
import { AlertTriangle, Check, Info } from "@/components/icons";
import { FamilyCodeLink } from "@/components/FamilyCodeLink";
import { TrustedContactCard } from "./TrustedContactCard";
import { EmergencyHelp } from "./EmergencyHelp";

const STYLES: Record<Verdict, string> = {
  RED: "bg-gradient-to-br from-red-500 to-red-700 text-white shadow-[0_30px_80px_-30px_rgb(239_68_68/0.8)] ring-1 ring-red-300/40",
  AMBER: "bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-[0_30px_80px_-30px_rgb(251_191_36/0.7)]",
  GREEN: "bg-gradient-to-br from-emerald-300 to-emerald-500 text-slate-950 shadow-[0_30px_80px_-30px_rgb(16_185_129/0.7)]",
};

const ICONS = { RED: AlertTriangle, AMBER: Info, GREEN: Check } as const;

type Props = {
  verdict: Verdict;
  yesCount: number;
  headingRef: Ref<HTMLHeadingElement>;
};

export function VerdictScreen({ verdict, yesCount, headingRef }: Props) {
  const copy = VERDICT_COPY[verdict];
  const Icon = ICONS[verdict];
  return (
    <div className="space-y-6">
      <section
        data-testid="verdict"
        data-verdict={verdict}
        aria-live="polite"
        className={`animate-rise relative flex min-h-[50vh] flex-col justify-center overflow-hidden rounded-[32px] p-7 sm:p-10 ${STYLES[verdict]} ${
          verdict === "RED" ? "motion-safe:animate-ring-pulse" : ""
        }`}
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15 blur-3xl" />
        <span aria-hidden="true" className="relative grid h-16 w-16 place-items-center rounded-2xl bg-black/15 ring-1 ring-white/25">
          <Icon size={34} strokeWidth={2.4} />
        </span>
        <p className="relative mt-5 text-lg font-bold uppercase tracking-[0.14em] opacity-85">{copy.label}</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="relative mt-3 text-balance text-[32px] font-extrabold leading-tight tracking-tight outline-none sm:text-5xl"
        >
          {copy.message}
        </h1>
        <p className="relative mt-6 text-lg font-medium opacity-85">
          You answered YES to {yesCount} of 3 questions.
        </p>
      </section>

      <TrustedContactCard emphasis />
      <FamilyCodeLink />
      <EmergencyHelp />
    </div>
  );
}
