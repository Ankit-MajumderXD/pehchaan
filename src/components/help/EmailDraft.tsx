"use client";

import { useId, useRef, useState } from "react";
import {
  RECIPIENT_GUIDANCE,
  buildAssistanceEmail,
  emailAsText,
  mailtoHref,
  type EmailDraft as Draft,
  type EmailRecipient,
  type SenderDetails,
} from "@/lib/help/email";
import type { IncidentFields } from "@/lib/help/summary";
import { Copy, ExternalLink, Info, MessageSquare } from "@/components/icons";

type Props = { fields: IncidentFields; sender: SenderDetails; preparedAt: Date };

/**
 * A ready-to-send email asking for help. The person picks the recipient, can edit every word, and sends it
 * from their own email app. Pehchaan never sends it and is not connected to the police or any bank.
 */
export function EmailDraft({ fields, sender, preparedAt }: Props) {
  const id = useId();
  const [recipient, setRecipient] = useState<EmailRecipient>("cyber-cell");
  const [draft, setDraft] = useState<Draft>(() => buildAssistanceEmail(fields, sender, preparedAt, "cyber-cell"));
  const [status, setStatus] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  function choose(r: EmailRecipient) {
    setRecipient(r);
    setDraft(buildAssistanceEmail(fields, sender, preparedAt, r));
    setStatus(null);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(emailAsText(draft));
      setStatus("Email copied. Paste it into a new email, add the address, and send it.");
    } catch {
      setStatus("Could not copy automatically. Press and hold the email below to copy it.");
      requestAnimationFrame(() => bodyRef.current?.select());
    }
  }

  const guidance = RECIPIENT_GUIDANCE[recipient];

  return (
    <section aria-labelledby={`${id}-title`} data-testid="email-draft" data-recipient={recipient} className="mt-6 rounded-[24px] bg-cream p-5 sm:p-6">
      <h3 id={`${id}-title`} className="flex items-center gap-3 text-[21px] font-semibold">
        <span className="icon-tile bg-paper">
          <MessageSquare size={20} />
        </span>
        Your email asking for help
      </h3>
      <p className="mt-2 text-[17px] leading-relaxed text-olive-soft">
        Pehchaan has written this from your details. Read it, change anything you like, then send it yourself.
      </p>

      <p id={`${id}-to`} className="mt-4 text-[16px] font-semibold text-olive">
        Who is it for?
      </p>
      <div role="radiogroup" aria-labelledby={`${id}-to`} className="segmented mt-2 grid-cols-2">
        {(Object.keys(RECIPIENT_GUIDANCE) as EmailRecipient[]).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={recipient === r}
            onClick={() => choose(r)}
            data-testid={`email-to-${r}`}
            className="segment text-[16px] sm:text-[17px]"
          >
            {RECIPIENT_GUIDANCE[r].label}
          </button>
        ))}
      </div>
      <p className="mt-3 flex items-start gap-2 text-[16px] leading-relaxed text-olive-soft">
        <Info size={17} className="mt-1 shrink-0 text-sage-700" />
        {guidance.where}
      </p>

      <label htmlFor={`${id}-subject`} className="mt-5 block text-[16px] font-semibold text-olive">
        Subject
      </label>
      <textarea
        id={`${id}-subject`}
        data-testid="email-subject"
        value={draft.subject}
        onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value.replace(/\n/g, " ") }))}
        rows={2}
        className="field min-h-14 resize-none text-[17px] leading-snug"
      />
      <label htmlFor={`${id}-body`} className="mt-4 block text-[16px] font-semibold text-olive">
        Message
      </label>
      <textarea
        id={`${id}-body`}
        ref={bodyRef}
        data-testid="email-body"
        value={draft.body}
        onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
        rows={16}
        className="field text-[16px] leading-relaxed"
      />

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => void copy()} data-testid="email-copy" className="btn btn-primary">
          <Copy size={20} />
          Copy email
        </button>
        <a href={mailtoHref(draft)} data-testid="email-open" className="btn btn-secondary">
          <ExternalLink size={19} />
          Open in email app
        </a>
      </div>
      {status && (
        <p role="status" data-testid="email-status" className="mt-3 text-[16px] font-semibold text-sage-ink">
          {status}
        </p>
      )}
      <p className="mt-4 text-[15px] leading-relaxed text-olive-soft">
        Pehchaan does not send this email and is not connected to the police, cybercrime.gov.in or any bank. Never add your OTP,
        PIN, password or card number. An email does not replace calling 1930 or filing at cybercrime.gov.in: do those first, as
        they are the fastest way to stop the money.
      </p>
    </section>
  );
}
