"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import {
  EMPTY_INCIDENT,
  FIELD_MAX,
  buildIncidentSummary,
  hasAnyDetail,
  type IncidentFields,
} from "@/lib/help/summary";
import { EMPTY_SENDER, STORY_MAX, type SenderDetails } from "@/lib/help/email";
import { EmailDraft } from "./EmailDraft";
import { Copy, FileText, Lock } from "@/components/icons";

// Details live only in this page's memory. Nothing is saved, uploaded or submitted anywhere.

const FIELDS: { key: keyof IncidentFields; label: string; hint?: string; type?: string; inputMode?: "decimal" | "tel" | "text" }[] = [
  { key: "amount", label: "Amount transferred (₹)", inputMode: "decimal" },
  { key: "paidTo", label: "UPI ID or bank account you paid to", hint: "For example: name@okbank" },
  { key: "reference", label: "Transaction reference (UTR)", hint: "Shown in your payment app or bank SMS" },
  { key: "time", label: "Approximate time of transaction", type: "datetime-local" },
  { key: "callerNumber", label: "Suspected caller's number", type: "tel", inputMode: "tel" },
];

const SENDER_FIELDS: { key: Exclude<keyof SenderDetails, "story">; label: string; hint?: string; type?: string; inputMode?: "tel" | "text" }[] = [
  { key: "name", label: "Your name" },
  { key: "phone", label: "Your mobile number", type: "tel", inputMode: "tel", hint: "So they can contact you back" },
  { key: "bank", label: "Your bank", hint: "For example: State Bank of India" },
  { key: "complaintNumber", label: "Complaint number, if you already reported", hint: "From the 1930 call or cybercrime.gov.in" },
];

const inputClass = "field";

export function IncidentForm() {
  const id = useId();
  const [fields, setFields] = useState<IncidentFields>(EMPTY_INCIDENT);
  const [sender, setSender] = useState<SenderDetails>(EMPTY_SENDER);
  const [summary, setSummary] = useState<string | null>(null);
  /** When the summary and email were made; the email draft is rebuilt each time. */
  const [madeAt, setMadeAt] = useState<Date | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const summaryRef = useRef<HTMLTextAreaElement>(null);

  function update(key: keyof IncidentFields, value: string) {
    setFields((f) => ({ ...f, [key]: value }));
    setSummary(null);
    setMadeAt(null);
    setStatus(null);
  }

  function updateSender(key: keyof SenderDetails, value: string) {
    setSender((s) => ({ ...s, [key]: value }));
    setSummary(null);
    setMadeAt(null);
    setStatus(null);
  }

  async function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const now = new Date();
    const text = buildIncidentSummary(fields, now);
    setSummary(text);
    setMadeAt(now);
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Summary copied. Paste it when you report, or read it out on the 1930 call.");
    } catch {
      setStatus("Could not copy automatically. Press and hold the summary below to copy it.");
      requestAnimationFrame(() => summaryRef.current?.select());
    }
  }

  function clear() {
    setFields(EMPTY_INCIDENT);
    setSender(EMPTY_SENDER);
    setSummary(null);
    setMadeAt(null);
    setStatus(null);
  }

  return (
    <section aria-labelledby={`${id}-title`} className="surface p-6 sm:p-7">
      <h2 id={`${id}-title`} className="flex items-center gap-3 text-[23px] font-semibold">
        <span className="icon-tile">
          <FileText size={22} />
        </span>
        Write down what happened
      </h2>
      <p className="mt-2 text-[18px] leading-relaxed text-olive-soft">
        Fill in what you know. Pehchaan makes a short summary to use when you report, and writes an email asking the
        police cyber crime cell or your bank for help. Leave anything you don&apos;t know empty. Not saved: it disappears
        when you close this page.
      </p>
      <p className="notice-warm mt-4 flex gap-3 p-4 text-[18px] font-semibold">
        <Lock size={20} className="mt-0.5 shrink-0 text-peach-700" />
        Never type your OTP, PIN, password or card number here.
      </p>

      <form onSubmit={generate} noValidate autoComplete="off" className="mt-5 space-y-5" data-testid="incident-form">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={`${id}-${f.key}`} className="field-label">
              {f.label}
            </label>
            <input
              id={`${id}-${f.key}`}
              data-testid={`incident-${f.key}`}
              type={f.type ?? "text"}
              inputMode={f.inputMode}
              value={fields[f.key]}
              onChange={(e) => update(f.key, e.target.value)}
              maxLength={FIELD_MAX}
              autoComplete="off"
              className={inputClass}
              aria-describedby={f.hint ? `${id}-${f.key}-hint` : undefined}
            />
            {f.hint && (
              <p id={`${id}-${f.key}-hint`} className="mt-1 text-[17px] text-olive-soft">
                {f.hint}
              </p>
            )}
          </div>
        ))}
        <fieldset className="space-y-5 rounded-[22px] bg-cream p-5">
          <legend className="sr-only">For your email (optional)</legend>
          <p aria-hidden="true" className="text-[17px] font-semibold text-olive">
            For your email <span className="font-normal text-olive-soft">(optional)</span>
          </p>
          {SENDER_FIELDS.map((f) => (
            <div key={f.key}>
              <label htmlFor={`${id}-s-${f.key}`} className="field-label text-[19px]">
                {f.label}
              </label>
              <input
                id={`${id}-s-${f.key}`}
                data-testid={`sender-${f.key}`}
                type={f.type ?? "text"}
                inputMode={f.inputMode}
                value={sender[f.key]}
                onChange={(e) => updateSender(f.key, e.target.value)}
                maxLength={FIELD_MAX}
                autoComplete="off"
                className={inputClass}
                aria-describedby={f.hint ? `${id}-s-${f.key}-hint` : undefined}
              />
              {f.hint && (
                <p id={`${id}-s-${f.key}-hint`} className="mt-1 text-[16px] text-olive-soft">
                  {f.hint}
                </p>
              )}
            </div>
          ))}
          <div>
            <label htmlFor={`${id}-s-story`} className="field-label text-[19px]">
              What happened, in your own words
            </label>
            <textarea
              id={`${id}-s-story`}
              data-testid="sender-story"
              value={sender.story}
              onChange={(e) => updateSender("story", e.target.value)}
              maxLength={STORY_MAX}
              rows={4}
              className={inputClass}
              placeholder="For example: A man called saying he was my son and needed money for a hospital."
            />
          </div>
        </fieldset>
        <button
          type="submit"
          data-testid="generate-summary"
          className="btn btn-primary btn-lg"
        >
          <Copy size={24} />
          Make summary and email
        </button>
      </form>

      {status && (
        <p role="status" data-testid="summary-status" className="mt-4 text-[18px] font-semibold text-sage-ink">
          {status}
        </p>
      )}
      {summary && (
        <div className="mt-4">
          <label htmlFor={`${id}-summary`} className="block text-[18px] font-semibold text-olive-soft">
            Your summary (made on this phone, not sent anywhere)
          </label>
          <textarea
            id={`${id}-summary`}
            ref={summaryRef}
            data-testid="incident-summary"
            readOnly
            value={summary}
            rows={11}
            className="field font-mono text-base leading-relaxed"
          />
        </div>
      )}
      {summary && madeAt && <EmailDraft key={madeAt.getTime()} fields={fields} sender={sender} preparedAt={madeAt} />}
      {(summary || hasAnyDetail(fields) || Object.values(sender).some((v) => v.trim())) && (
        <button
          type="button"
          onClick={clear}
          data-testid="clear-incident"
          className="btn btn-secondary mt-4"
        >
          Clear details
        </button>
      )}
    </section>
  );
}
