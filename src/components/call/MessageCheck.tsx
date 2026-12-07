"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { scoreText } from "@/lib/rules/score";
import { stopSpeaking } from "@/lib/speech";
import { CoachCard } from "./CoachCard";
import { HighlightedText } from "./HighlightedText";
import { ArrowLeft, Lock, ShieldCheck } from "@/components/icons";

export const MESSAGE_MAX_LENGTH = 5000;

/** Paste a WhatsApp/SMS message or a voice-note transcript. Checked in this browser only. */
export function MessageCheck({ onBack }: { onBack: () => void }) {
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
      <button type="button" onClick={onBack} data-testid="tab-listen" className="btn btn-ghost w-auto px-4 text-[19px]">
        <ArrowLeft size={20} />
        Back to listening
      </button>

      <form onSubmit={onSubmit} className="surface space-y-4 p-6 sm:p-8" data-testid="message-form">
        <div>
          <h1 className="display text-[36px]">Check a message</h1>
          <p className="mt-1 text-[19px] text-olive-soft">An SMS, a WhatsApp message, or the words of a voice note.</p>
        </div>
        <label htmlFor={`${id}-msg`} className="field-label pt-2">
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
        <p className="flex items-start gap-2 text-[17px] text-olive-soft">
          <Lock size={17} className="mt-1 shrink-0" />
          Checked on this phone only. Never type your OTP, PIN or passwords here.
        </p>
        <button type="submit" disabled={!text.trim()} data-testid="check-message" className="btn btn-primary btn-lg">
          <ShieldCheck size={24} />
          Check this message
        </button>
      </form>

      {result && checked !== null && (
        <>
          <CoachCard result={result} />
          <section aria-labelledby={`${id}-checked`} className="surface overflow-hidden">
            <h2 id={`${id}-checked`} className="px-6 pb-1 pt-5 text-[19px] font-semibold">
              The message, with warning signs marked
            </h2>
            <div data-testid="message-highlighted" className="whitespace-pre-wrap break-words px-6 pb-6 pt-2 text-[21px] leading-[1.7] text-olive">
              <HighlightedText text={checked} indicators={result.indicators} />
            </div>
          </section>
        </>
      )}

      {(text || checked !== null) && (
        <button type="button" onClick={clear} data-testid="clear-message" className="btn btn-secondary">
          Clear and start over
        </button>
      )}
    </div>
  );
}
