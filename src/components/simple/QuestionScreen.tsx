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
    <div key={index} className="animate-rise surface p-7 sm:p-10">
      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index + 1}
        aria-label={`Question ${index + 1} of ${total}`}
        className="flex gap-2"
      >
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full transition-colors duration-500 ${i <= index ? "bg-sage-500" : "bg-sage-50"}`} />
        ))}
      </div>
      <p className="eyebrow mt-6" data-testid="progress-label">
        Question {index + 1} of {total}
      </p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        data-testid="question"
        className="mt-3 text-balance text-[29px] font-semibold leading-snug tracking-tight text-olive outline-none sm:text-[36px]"
      >
        {question}
      </h1>
      <div className="mt-9 grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onAnswer(true)}
          data-testid="answer-yes"
          className="btn min-h-24 rounded-[28px] bg-peach-100 text-[30px] font-semibold text-olive hover:bg-[#ead0bf]"
        >
          <Check size={28} strokeWidth={2.6} />
          Yes
        </button>
        <button
          type="button"
          onClick={() => onAnswer(false)}
          data-testid="answer-no"
          className="btn min-h-24 rounded-[28px] bg-sage-50 text-[30px] font-semibold text-olive hover:bg-sage-100"
        >
          <X size={28} strokeWidth={2.6} />
          No
        </button>
      </div>
    </div>
  );
}
