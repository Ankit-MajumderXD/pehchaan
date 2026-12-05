"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import {
  EMPTY_INCIDENT,
  FIELD_MAX,
  buildIncidentSummary,
  hasAnyDetail,
  type IncidentFields,
} from "@/lib/help/summary";
import { Copy, FileText, Lock } from "@/components/icons";

// Details live only in this page's memory. Nothing is saved, uploaded or submitted anywhere.

const FIELDS: { key: keyof IncidentFields; label: string; hint?: string; type?: string; inputMode?: "decimal" | "tel" | "text" }[] = [
  { key: "amount", label: "Amount transferred (₹)", inputMode: "decimal" },
  { key: "paidTo", label: "UPI ID or bank account you paid to", hint: "For example: name@okbank" },
  { key: "reference", label: "Transaction reference (UTR)", hint: "Shown in your payment app or bank SMS" },
  { key: "time", label: "Approximate time of transaction", type: "datetime-local" },
  { key: "callerNumber", label: "Suspected caller's number", type: "tel", inputMode: "tel" },
];

const inputClass = "field";

export function IncidentForm() {
  const id = useId();
  const [fields, setFields] = useState<IncidentFields>(EMPTY_INCIDENT);
  const [summary, setSummary] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const summaryRef = useRef<HTMLTextAreaElement>(null);

  function update(key: keyof IncidentFields, value: string) {
    setFields((f) => ({ ...f, [key]: value }));
    setSummary(null);
    setStatus(null);
  }

  async function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = buildIncidentSummary(fields, new Date());
    setSummary(text);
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
    setSummary(null);
    setStatus(null);
  }

  return (
    <section aria-labelledby={`${id}-title`} className="surface p-6 sm:p-7">
      <h2 id={`${id}-title`} className="flex items-center gap-3 text-2xl font-bold">
        <span className="icon-tile">
          <FileText size={22} />
        </span>
        Write down what happened
      </h2>
      <p className="mt-2 text-lg leading-relaxed text-neutral-300">
        Fill in what you know, then copy a short summary to use when you report. Leave anything you don&apos;t know
        empty. Not saved: it disappears when you close this page.
      </p>
      <p className="notice-amber mt-4 flex gap-3 p-4 text-lg font-semibold">
        <Lock size={20} className="mt-0.5 shrink-0 text-amber-300" />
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
              <p id={`${id}-${f.key}-hint`} className="mt-1 text-lg text-neutral-400">
                {f.hint}
              </p>
            )}
          </div>
        ))}
        <button
          type="submit"
          data-testid="generate-summary"
          className="btn btn-primary btn-lg"
        >
          <Copy size={24} />
          Make and copy summary
        </button>
      </form>

      {status && (
        <p role="status" data-testid="summary-status" className="mt-4 text-lg font-semibold text-lime-200">
          {status}
        </p>
      )}
      {summary && (
        <div className="mt-4">
          <label htmlFor={`${id}-summary`} className="block text-lg font-semibold text-neutral-300">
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
      {(summary || hasAnyDetail(fields)) && (
        <button
          type="button"
          onClick={clear}
          data-testid="clear-incident"
          className="btn btn-secondary mt-4 font-semibold"
        >
          Clear details
        </button>
      )}
    </section>
  );
}
