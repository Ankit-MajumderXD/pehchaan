"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { QUESTIONS, VERDICT_COPY, countYes, getVerdict } from "@/lib/simple/verdict";
import { canSpeak, speak, stopSpeaking } from "@/lib/speech";
import { FluidOrb } from "@/components/orb/FluidOrb";
import { QuestionScreen } from "./QuestionScreen";
import { VerdictScreen } from "./VerdictScreen";
import { TrustedContactCard } from "./TrustedContactCard";
import { EmergencyHelp } from "./EmergencyHelp";
import { Features } from "./Features";
import { ArrowLeft, Clock, Lock, Phone, ShieldCheck, Volume } from "@/components/icons";

type Step = "home" | number | "verdict";

const noopSubscribe = () => () => {};

/** story: the illustrated "hook" panel shown further down the home page. */
export function SimpleMode({ story }: { story?: ReactNode }) {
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
    else if (typeof step === "number") goTo(step === 0 ? "home" : step - 1, answers.slice(0, Math.max(0, step - 1)));
  }

  function toggleReadAloud() {
    const next = !readAloud;
    setReadAloud(next);
    if (!next) stopSpeaking();
    else if (typeof step === "number") say(QUESTIONS[step], true);
    else if (step === "verdict") say(VERDICT_COPY[getVerdict(answers)].message, true);
  }

  if (step !== "home") {
    return (
      <div className="mx-auto w-full max-w-2xl px-5 pb-12 sm:px-8">
        <nav aria-label="Check controls" className="mb-6 flex flex-wrap items-center gap-2">
          <button type="button" onClick={back} data-testid="back" className="btn btn-secondary w-auto px-5 text-[19px]">
            <ArrowLeft size={20} />
            Back
          </button>
          <button type="button" onClick={() => goTo("home", [])} data-testid="start-again" className="btn btn-ghost w-auto px-5 text-[19px]">
            Start again
          </button>
          {speechSupported && (
            <button
              type="button"
              onClick={toggleReadAloud}
              aria-pressed={readAloud}
              data-testid="read-aloud"
              className="btn btn-ghost ml-auto w-auto px-4 text-[18px]"
            >
              <Volume size={20} />
              {readAloud ? "Read aloud: On" : "Read aloud: Off"}
            </button>
          )}
        </nav>

        {typeof step === "number" && (
          <QuestionScreen index={step} total={QUESTIONS.length} question={QUESTIONS[step]} headingRef={headingRef} onAnswer={answer} />
        )}
        {step === "verdict" && (
          <VerdictScreen verdict={getVerdict(answers)} yesCount={countYes(answers)} headingRef={headingRef} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-12 sm:px-8">
      {/* Hero */}
      <section className="grid items-center gap-6 pb-10 pt-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12 lg:pt-10">
        <div className="animate-rise text-center lg:text-left">
          <p className="eyebrow justify-center lg:justify-start">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-peach-400" />
            Someone asking you for money or details?
          </p>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="display mt-5 text-balance text-[46px] outline-none sm:text-[64px] lg:text-[76px]"
          >
            AI can clone a voice. <em className="text-sage-ink">It can&apos;t clone a secret.</em>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-balance text-[21px] leading-relaxed text-olive-soft lg:mx-0">
            Your personal companion for recognising suspicious calls, verifying identities and responding safely.
          </p>
          <div className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row lg:mx-0">
            <button type="button" onClick={() => goTo(0, [])} data-testid="start" className="btn btn-primary btn-lg sm:flex-1">
              <ShieldCheck size={26} />
              Protect me
            </button>
            <a href="#features" data-testid="explore" className="btn btn-secondary btn-lg whitespace-nowrap px-6 sm:flex-1">
              Explore protection
            </a>
          </div>
          <ul className="mx-auto mt-6 flex max-w-xl flex-wrap justify-center gap-x-5 gap-y-2 text-[16px] text-olive-soft lg:mx-0 lg:justify-start">
            <li className="inline-flex items-center gap-2">
              <Clock size={17} className="text-sage-700" />3 quick yes/no questions
            </li>
            <li className="inline-flex items-center gap-2">
              <Lock size={17} className="text-sage-700" />
              Never asks for your OTP or PIN
            </li>
            <li className="inline-flex items-center gap-2">
              <Phone size={17} className="text-sage-700" />
              One tap to someone you trust
            </li>
          </ul>
        </div>
        <div className="relative mx-auto w-full max-w-[420px] animate-fade">
          <FluidOrb activity="listening" tone="calm" className="w-full" />
        </div>
      </section>

      <Features />

      {story && <div className="mt-16">{story}</div>}

      <section aria-labelledby="ready-title" className="mt-16">
        <h2 id="ready-title" className="display text-center text-[38px] sm:text-[46px]">
          Be ready before the call comes.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-[19px] leading-relaxed text-olive-soft">
          Scammers win by keeping you alone and rushed. Save one person you trust, so help is a single tap away.
        </p>
        <div className="mt-8 grid gap-6 lg:grid-cols-2 lg:items-start">
          <TrustedContactCard />
          <EmergencyHelp />
        </div>
      </section>
    </div>
  );
}
