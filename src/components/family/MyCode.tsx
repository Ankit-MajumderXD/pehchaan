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
      <div className="notice-warm flex gap-4 p-6">
        <AlertTriangle size={26} className="mt-0.5 shrink-0 text-peach-700" />
        <p data-testid="my-code-warning" className="text-[21px] font-semibold leading-snug text-olive">
          {MY_CODE_WARNING}
        </p>
      </div>

      {visible ? (
        <CodeDisplay secret={secret} me={me} onHide={() => setVisible(false)} />
      ) : (
        <button type="button" onClick={() => setVisible(true)} data-testid="show-my-code" className={primaryButton}>
          <Key size={24} />
          Show my code
        </button>
      )}

      <section className={`${card} flex items-start gap-4`}>
        <span className="icon-tile">
          <Users size={22} />
        </span>
        <p className="text-[20px] leading-relaxed text-olive-soft">
          Your name in this family is <strong className="font-semibold text-olive">“{me.name}”</strong>. Your family
          must add you with exactly this name to check your code.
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
      <p role="alert" className="notice-warm p-6 text-[21px]">
        This browser could not make your code. Please try another browser, such as Chrome.
      </p>
    );
  }

  const pct = seconds === null ? 1 : (seconds * 1000) / WINDOW_MS;
  const R = 26;
  const C = 2 * Math.PI * R;
  const digits = code ? code.split("") : Array.from({ length: 6 }, () => "·");
  const ending = seconds !== null && seconds <= 5;

  return (
    <section aria-labelledby="my-code-title" className="surface-sage animate-rise p-6 text-center sm:p-9">
      <h2 id="my-code-title" className="eyebrow justify-center">
        My code
      </h2>
      <p
        data-testid="my-code"
        aria-label={code ? `Your code is ${code.split("").join(" ")}` : "Loading your code"}
        className="mt-5 flex items-center justify-center gap-1.5 font-mono font-semibold tabular-nums text-olive min-[380px]:gap-2"
      >
        {digits.map((d, i) => (
          <span key={i} className="contents">
            {i === 3 && <span aria-hidden="true" className="w-1.5 min-[380px]:w-3" />}
            <span className="grid h-[64px] w-[42px] place-items-center rounded-2xl bg-paper text-[34px] shadow-[var(--shadow-soft)] min-[380px]:h-[70px] min-[380px]:w-[46px] min-[380px]:text-[38px] sm:h-[84px] sm:w-[58px] sm:text-[48px]">
              {d}
            </span>
          </span>
        ))}
      </p>

      <div className="mt-6 flex items-center justify-center gap-4">
        <div
          role="progressbar"
          aria-label="Time until the code changes"
          aria-valuemin={0}
          aria-valuemax={30}
          aria-valuenow={seconds ?? 30}
          className="relative h-16 w-16"
        >
          <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden="true">
            <circle cx="32" cy="32" r={R} fill="none" stroke="rgb(255 253 250)" strokeWidth="5" />
            <circle
              cx="32"
              cy="32"
              r={R}
              fill="none"
              stroke={ending ? "#d9ac91" : "#657d68"}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - pct)}
              className="transition-[stroke-dashoffset] duration-1000 ease-linear"
            />
          </svg>
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-[17px] font-semibold tabular-nums text-olive">
            {seconds ?? ""}
          </span>
        </div>
        <p data-testid="my-code-countdown" className="text-left text-[19px] text-olive-soft">
          {seconds === null ? " " : `New code in ${seconds} second${seconds === 1 ? "" : "s"}`}
        </p>
      </div>
      <button type="button" onClick={onHide} className={`${secondaryButton} mt-6`}>
        Hide my code
      </button>
    </section>
  );
}
