import type { Ref } from "react";
import { VERDICT_COPY, type Verdict } from "@/lib/simple/verdict";
import { AlertTriangle, Check, Info } from "@/components/icons";
import { FamilyCodeLink } from "@/components/FamilyCodeLink";
import { TrustedContactCard } from "./TrustedContactCard";
import { EmergencyHelp } from "./EmergencyHelp";

// Calm but unmistakable: each verdict has its own colour, icon and label, and no flashing.
const STYLES: Record<Verdict, { card: string; accent: string; icon: string }> = {
  RED: { card: "bg-terra-50", accent: "text-terra-ink", icon: "bg-terracotta text-paper" },
  AMBER: { card: "bg-peach-50", accent: "text-peach-700", icon: "bg-peach-400 text-paper" },
  GREEN: { card: "bg-sage-50", accent: "text-sage-ink", icon: "bg-sage-700 text-paper" },
};

const ICONS = { RED: AlertTriangle, AMBER: Info, GREEN: Check } as const;

type Props = {
  verdict: Verdict;
  yesCount: number;
  headingRef: Ref<HTMLHeadingElement>;
};

export function VerdictScreen({ verdict, yesCount, headingRef }: Props) {
  const copy = VERDICT_COPY[verdict];
  const style = STYLES[verdict];
  const Icon = ICONS[verdict];
  return (
    <div className="space-y-6">
      <section
        data-testid="verdict"
        data-verdict={verdict}
        aria-live="polite"
        className={`animate-rise flex min-h-[46vh] flex-col justify-center rounded-[32px] p-8 sm:p-11 ${style.card}`}
      >
        <span aria-hidden="true" className={`grid h-16 w-16 place-items-center rounded-full ${style.icon}`}>
          <Icon size={32} strokeWidth={2.2} />
        </span>
        <p className={`mt-6 text-[17px] font-semibold uppercase tracking-[0.14em] ${style.accent}`}>{copy.label}</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="display mt-3 text-balance text-[38px] outline-none sm:text-[52px]"
        >
          {copy.message}
        </h1>
        <p className="mt-6 text-[18px] text-olive-soft">You answered yes to {yesCount} of 3 questions.</p>
      </section>

      <TrustedContactCard emphasis />
      <FamilyCodeLink />
      <EmergencyHelp />
    </div>
  );
}
