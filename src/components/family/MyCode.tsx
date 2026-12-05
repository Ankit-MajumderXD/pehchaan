"use client";

import { useEffect, useState } from "react";
import { WINDOW_MS, generateCode, secondsRemaining } from "@/lib/family/code";
import type { Member } from "@/lib/family/storage";
import { card, primaryButton, secondaryButton } from "./ui";
import { AlertTriangle, Key, Users } from "@/components/icons";

export const MY_CODE_WARNING =
  "Only read this code when YOU are calling your family. Never read it to someone who called you.";

type Props = { secret: string; me: Member };

/** Shows only this phone's own code. It never shows anyone else's. */
export function MyCode({ secret, me }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex gap-4 rounded-[28px] bg-gradient-to-br from-amber-300 to-amber-400 p-6 text-slate-950 shadow-[0_20px_50px_-30px_rgb(251_191_36/0.9)]">
        <AlertTriangle size={30} strokeWidth={2.4} className="mt-0.5 shrink-0" />
        <p data-testid="my-code-warning" className="text-[23px] font-bold leading-snug">
          {MY_CODE_WARNING}
        </p>
      </div>

      {visible ? (
        <CodeDisplay secret={secret} me={me} onHide={() => setVisible(false)} />
      ) : (
        <button type="button" onClick={() => setVisible(true)} data-testid="show-my-code" className={primaryButton}>
          <Key size={26} />
          Show my code
        </button>
      )}

      <section className={`${card} flex items-start gap-4`}>
        <span className="icon-tile">
          <Users size={22} />
        </span>
        <p className="text-[22px] leading-relaxed text-slate-200">
          Your name in this family is <strong className="text-white">“{me.name}”</strong>. Your family must add you
          with exactly this name to check your code.
        </p>
      </section>
    </div>
  );
}

function CodeDisplay({ secret, me, onHide }: Props & { onHide: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function tick() {
      try {
        const c = await generateCode(secret, me.id, Date.now());
        if (cancelled) return;
        setCode(c);
        setSeconds(secondsRemaining(Date.now()));
      } catch {
        if (!cancelled) setFailed(true);
      }
    }
    void tick();
    const id = window.setInterval(() => void tick(), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [secret, me.id]);

  if (failed) {
    return (
      <p role="alert" className="rounded-3xl bg-amber-400/10 p-6 text-[22px] text-amber-100 ring-1 ring-amber-300/40">
        This browser could not make your code. Please try another browser, such as Chrome.
      </p>
    );
  }

  const pct = seconds === null ? 1 : (seconds * 1000) / WINDOW_MS;
  const R = 26;
  const C = 2 * Math.PI * R;
  const digits = code ? code.split("") : Array.from({ length: 6 }, () => "·");

  return (
    <section
      aria-labelledby="my-code-title"
      className="animate-rise relative overflow-hidden rounded-[32px] border border-emerald-400/30 bg-gradient-to-b from-emerald-400/[0.10] via-ink-1 to-ink-1 p-6 text-center shadow-[0_30px_80px_-40px_rgb(16_185_129/0.8)] sm:p-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -top-28 left-1/2 h-56 w-80 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl" />
      <h2 id="my-code-title" className="eyebrow relative justify-center text-emerald-300">
        My code
      </h2>
      <p
        data-testid="my-code"
        aria-label={code ? `Your code is ${code.split("").join(" ")}` : "Loading your code"}
        className="relative mt-5 flex items-center justify-center gap-1.5 font-mono font-bold tabular-nums text-white min-[380px]:gap-2"
      >
        {digits.map((d, i) => (
          <span key={i} className="contents">
            {i === 3 && <span aria-hidden="true" className="w-1.5 min-[380px]:w-3" />}
            <span className="grid h-[62px] w-[42px] place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-[34px] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] min-[380px]:h-[68px] min-[380px]:w-[46px] min-[380px]:text-[38px] sm:h-20 sm:w-14 sm:text-[46px]">
              {d}
            </span>
          </span>
        ))}
      </p>

      <div className="relative mt-6 flex items-center justify-center gap-4">
        <div
          role="progressbar"
          aria-label="Time until the code changes"
          aria-valuemin={0}
          aria-valuemax={30}
          aria-valuenow={seconds ?? 30}
          className="relative h-16 w-16"
        >
          <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden="true">
            <circle cx="32" cy="32" r={R} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="5" />
            <circle
              cx="32"
              cy="32"
              r={R}
              fill="none"
              stroke={seconds !== null && seconds <= 5 ? "#fbbf24" : "#34d399"}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - pct)}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear"
            />
          </svg>
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-lg font-bold tabular-nums text-white">
            {seconds ?? ""}
          </span>
        </div>
        <p data-testid="my-code-countdown" className="text-left text-[20px] text-slate-200">
          {seconds === null ? "\u00a0" : `New code in ${seconds} second${seconds === 1 ? "" : "s"}`}
        </p>
      </div>
      <button type="button" onClick={onHide} className={`${secondaryButton} relative mt-6`}>
        Hide my code
      </button>
    </section>
  );
}
