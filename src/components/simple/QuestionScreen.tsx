import type { Ref } from "react";
import { Check, X } from "@/components/icons";

type Props = {
  index: number;
  total: number;
  question: string;
  headingRef: Ref<HTMLHeadingElement>;
  onAnswer: (yes: boolean) => void;
};

export function QuestionScreen({ index, total, question, headingRef, onAnswer }: Props) {
  return (
    <div key={index} className="animate-rise surface p-6 sm:p-9">
      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index + 1}
        aria-label={`Question ${index + 1} of ${total}`}
        className="flex gap-2"
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-2 flex-1 rounded-full transition-colors ${
              i <= index ? "bg-gradient-to-r from-blue-500 to-indigo-400 shadow-[0_0_12px_rgb(59_130_246/0.6)]" : "bg-white/10"
            }`}
          />
        ))}
      </div>
      <p className="eyebrow mt-5" data-testid="progress-label">
        Question {index + 1} of {total}
      </p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        data-testid="question"
        className="mt-3 text-balance text-[28px] font-bold leading-snug tracking-tight text-white outline-none sm:text-4xl"
      >
        {question}
      </h1>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onAnswer(true)}
          data-testid="answer-yes"
          className="btn min-h-24 rounded-3xl bg-gradient-to-b from-amber-300 to-amber-400 text-3xl font-extrabold text-slate-950 shadow-[0_12px_30px_-12px_rgb(251_191_36/0.7),inset_0_1px_0_rgb(255_255_255/0.4)] hover:from-amber-200 hover:to-amber-300"
        >
          YES
          <Check size={28} strokeWidth={3} />
        </button>
        <button
          type="button"
          onClick={() => onAnswer(false)}
          data-testid="answer-no"
          className="btn min-h-24 rounded-3xl border border-white/20 bg-white/[0.06] text-3xl font-extrabold text-white hover:bg-white/[0.12]"
        >
          NO
          <X size={28} strokeWidth={3} />
        </button>
      </div>
    </div>
  );
}
