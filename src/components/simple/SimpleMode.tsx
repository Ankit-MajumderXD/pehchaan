"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { QUESTIONS, VERDICT_COPY, countYes, getVerdict } from "@/lib/simple/verdict";
import { canSpeak, speak, stopSpeaking } from "@/lib/speech";
import { QuestionScreen } from "./QuestionScreen";
import { VerdictScreen } from "./VerdictScreen";
import { TrustedContactCard } from "./TrustedContactCard";
import { EmergencyHelp } from "./EmergencyHelp";
import { FamilyCodeLink } from "@/components/FamilyCodeLink";
import { ArrowLeft, Clock, Lock, Phone, ShieldCheck, Volume } from "@/components/icons";

type Step = "home" | number | "verdict";

const noopSubscribe = () => () => {};

/** heroVisual: the story panel shown beside (desktop) or below (mobile) the main action on the home step. */
export function SimpleMode({ heroVisual }: { heroVisual?: ReactNode }) {
  const [step, setStep] = useState<Step>("home");
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [readAloud, setReadAloud] = useState(true);
  const speechSupported = useSyncExternalStore(noopSubscribe, canSpeak, () => false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  // Move keyboard / screen-reader focus to the new heading whenever the screen changes.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => stopSpeaking, []);

  function say(text: string, enabled = readAloud) {
    if (enabled) speak(text);
  }

  function goTo(next: Step, nextAnswers: boolean[]) {
    setAnswers(nextAnswers);
    setStep(next);
    if (typeof next === "number") say(QUESTIONS[next]);
    else if (next === "verdict") say(VERDICT_COPY[getVerdict(nextAnswers)].message);
    else stopSpeaking();
  }

  function answer(yes: boolean) {
    if (typeof step !== "number") return;
    const next = [...answers.slice(0, step), yes];
    goTo(step + 1 < QUESTIONS.length ? step + 1 : "verdict", next);
  }

  function back() {
    if (step === "verdict") goTo(QUESTIONS.length - 1, answers.slice(0, QUESTIONS.length - 1));
    else if (typeof step === "number")
      goTo(step === 0 ? "home" : step - 1, answers.slice(0, Math.max(0, step - 1)));
  }

  function toggleReadAloud() {
    const next = !readAloud;
    setReadAloud(next);
    if (!next) stopSpeaking();
    else if (typeof step === "number") say(QUESTIONS[step], true);
    else if (step === "verdict") say(VERDICT_COPY[getVerdict(answers)].message, true);
  }

  const inFlow = step !== "home";

  return (
    <div className={`mx-auto w-full px-4 pb-12 sm:px-8 ${inFlow ? "max-w-2xl" : "max-w-5xl"}`}>
      {inFlow && (
        <nav aria-label="Check controls" className="mb-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={back}
            data-testid="back"
            className="btn btn-secondary w-auto px-5"
          >
            <ArrowLeft size={22} />
            Back
          </button>
          <button
            type="button"
            onClick={() => goTo("home", [])}
            data-testid="start-again"
            className="btn btn-secondary w-auto px-5"
          >
            Start again
          </button>
          {speechSupported && (
            <button
              type="button"
              onClick={toggleReadAloud}
              aria-pressed={readAloud}
              data-testid="read-aloud"
              className="ml-auto inline-flex min-h-16 items-center gap-2 rounded-2xl px-4 text-lg font-semibold text-lime-300 hover:bg-lime-500/10"
            >
              <Volume size={22} />
              {readAloud ? "Read aloud: On" : "Read aloud: Off"}
            </button>
          )}
        </nav>
      )}

      {step === "home" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:items-center lg:gap-10">
          <section className="animate-rise relative overflow-hidden rounded-[32px] border border-line bg-gradient-to-b from-ink-2 to-ink-1 px-5 pb-7 pt-9 text-center shadow-[var(--shadow-surface)] sm:px-10 sm:pt-12 lg:px-10 lg:py-12 lg:text-left">
            <p className="eyebrow relative justify-center lg:justify-start">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-400" />
              Pause before you pay
            </p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="relative mt-4 text-balance bg-gradient-to-b from-white to-neutral-300 bg-clip-text text-[34px] font-bold leading-[1.12] tracking-tight text-transparent outline-none sm:text-5xl lg:text-[52px]"
            >
              Someone is asking me for money or details?
            </h1>
            <p className="relative mx-auto mt-5 max-w-lg text-[22px] leading-relaxed text-neutral-300 lg:mx-0">
              Take a breath. Don&apos;t send money or share details yet.
            </p>
            <button
              type="button"
              onClick={() => goTo(0, [])}
              data-testid="start"
              className="btn btn-primary relative mt-8 min-h-24 rounded-3xl text-[30px]"
            >
              <ShieldCheck size={30} />
              Start checking
            </button>
            <ul className="relative mt-6 grid gap-2 text-left text-[17px] text-neutral-300 sm:grid-cols-3 sm:text-center lg:grid-cols-1 lg:text-left">
              <li className="flex items-center gap-2.5 sm:flex-col sm:gap-1.5 lg:flex-row lg:gap-2.5">
                <Clock size={20} className="shrink-0 text-lime-300" />3 quick questions
              </li>
              <li className="flex items-center gap-2.5 sm:flex-col sm:gap-1.5 lg:flex-row lg:gap-2.5">
                <Lock size={20} className="shrink-0 text-lime-300" />
                Never asks for your OTP, PIN or passwords
              </li>
              <li className="flex items-center gap-2.5 sm:flex-col sm:gap-1.5 lg:flex-row lg:gap-2.5">
                <Phone size={20} className="shrink-0 text-lime-300" />
                One tap to someone you trust
              </li>
            </ul>
          </section>
          {heroVisual}
          </div>
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            <div className="space-y-6">
              <TrustedContactCard />
              <FamilyCodeLink />
            </div>
            <EmergencyHelp />
          </div>
        </div>
      )}

      {typeof step === "number" && (
        <QuestionScreen
          index={step}
          total={QUESTIONS.length}
          question={QUESTIONS[step]}
          headingRef={headingRef}
          onAnswer={answer}
        />
      )}

      {step === "verdict" && (
        <VerdictScreen verdict={getVerdict(answers)} yesCount={countYes(answers)} headingRef={headingRef} />
      )}
    </div>
  );
}
