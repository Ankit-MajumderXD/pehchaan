"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { scoreText } from "@/lib/rules/score";
import { stopSpeaking } from "@/lib/speech";
import { CoachCard } from "./CoachCard";
import { HighlightedText } from "./HighlightedText";
import { Lock, ShieldCheck } from "@/components/icons";

export const MESSAGE_MAX_LENGTH = 5000;

/** Paste a WhatsApp/SMS message or a voice-note transcript. Checked in this browser only. */
export function MessageCheck() {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<string | null>(null);
  const id = useId();
  const result = useMemo(() => (checked === null ? null : scoreText(checked)), [checked]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setChecked(text.trim() ? text : null);
  }

  function clear() {
    stopSpeaking();
    setText("");
    setChecked(null);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="surface space-y-4 p-5 sm:p-7" data-testid="message-form">
        <label htmlFor={`${id}-msg`} className="field-label">
          Paste the message here
        </label>
        <textarea
          id={`${id}-msg`}
          data-testid="message-input"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setChecked(null);
          }}
          maxLength={MESSAGE_MAX_LENGTH}
          rows={6}
          className="field"
          placeholder="For example: Papa, my phone broke. Send money on this number right now…"
        />
        <p className="flex items-start gap-2 text-lg text-neutral-400">
          <Lock size={18} className="mt-1 shrink-0" />
          Checked on this phone only. Never type your OTP, PIN or passwords here.
        </p>
        <button
          type="submit"
          disabled={!text.trim()}
          data-testid="check-message"
          className="btn btn-primary btn-lg text-[26px]"
        >
          <ShieldCheck size={26} />
          Check this message
        </button>
      </form>

      {result && checked !== null && (
        <>
          <CoachCard result={result} waiting={false} waitingText="" />
          <section aria-labelledby={`${id}-checked`} className="surface overflow-hidden">
            <h2 id={`${id}-checked`} className="border-b border-line px-5 py-4 text-xl font-bold">
              The message, with warning signs marked
            </h2>
            <div
              data-testid="message-highlighted"
              className="whitespace-pre-wrap break-words bg-ink-0/60 px-5 py-4 text-[22px] leading-[1.7] text-neutral-100"
            >
              <HighlightedText text={checked} indicators={result.indicators} />
            </div>
          </section>
        </>
      )}

      {(text || checked !== null) && (
        <button
          type="button"
          onClick={clear}
          data-testid="clear-message"
          className="btn btn-secondary font-semibold"
        >
          Clear and start over
        </button>
      )}
    </div>
  );
}
