"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { MESSAGE_OUTCOME_COPY, MESSAGE_TEXT_MAX, assessMessage, type MessageAssessment, type MessageOutcome, type MessageSource } from "@/lib/message/assess";
import { useLocationSearch } from "@/components/family/useLocationParts";
import { HighlightedText } from "@/components/call/HighlightedText";
import { ScreenshotReader } from "@/components/intelligence/ScreenshotReader";
import { ResourceList } from "@/components/intelligence/ResourceList";
import { TrustedContactCard } from "@/components/simple/TrustedContactCard";
import { AlertTriangle, Check, Info, LinkIcon, Lock, Share, ShieldCheck, X } from "@/components/icons";

const OUTCOME_STYLE: Record<MessageOutcome, { card: string; accent: string; Icon: typeof Info }> = {
  NO_STRONG_SIGNS: { card: "bg-sage-50", accent: "text-sage-ink", Icon: ShieldCheck },
  NEEDS_VERIFICATION: { card: "bg-peach-50", accent: "text-peach-700", Icon: Info },
  HIGH_CONCERN: { card: "bg-terra-50", accent: "text-terra-ink", Icon: AlertTriangle },
};
const TONE_BAR = { red: "border-terracotta", amber: "border-peach-400", neutral: "border-sage-300" } as const;

const noopSubscribe = () => () => {};
const canShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

/** Text shared into Pehchaan (installed app share sheet), from ?title=&text=&url=. */
function sharedText(search: string): string {
  if (!search) return "";
  const p = new URLSearchParams(search);
  return [p.get("title"), p.get("text"), p.get("url")].filter(Boolean).join("\n").slice(0, MESSAGE_TEXT_MAX);
}

export function MessageCheckApp() {
  const id = useId();
  const search = useLocationSearch();
  const shareSupported = useSyncExternalStore(noopSubscribe, canShare, () => false);
  const [text, setText] = useState("");
  const [source, setSource] = useState<MessageSource>("pasted");
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [checked, setChecked] = useState<{ text: string; source: MessageSource } | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  /** Bumped by "Clear everything" so the screenshot picker unmounts and releases its preview. */
  const [readerKey, setReaderKey] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const prefilled = useRef(false);

  // Content shared from another app arrives in the address; it is used once and removed from the address bar.
  useEffect(() => {
    const shared = sharedText(search);
    if (!shared || prefilled.current) return;
    prefilled.current = true;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    queueMicrotask(() => {
      setText(shared);
      setSource("shared");
      setOcrNote("Shared from another app. Check the words, then tap Check.");
    });
  }, [search]);

  const result: MessageAssessment | null = useMemo(() => (checked ? assessMessage(checked) : null), [checked]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!text.trim()) return;
    setShareStatus(null);
    setChecked({ text, source });
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  function clearAll() {
    setText("");
    setSource("pasted");
    setOcrNote(null);
    setChecked(null);
    setShareStatus(null);
    setReaderKey((k) => k + 1);
  }

  async function shareResult(r: MessageAssessment) {
    const copy = MESSAGE_OUTCOME_COPY[r.outcome];
    try {
      await navigator.share({
        title: "Pehchaan message check",
        text: `I checked a forwarded message with Pehchaan: ${copy.title}. ${copy.sentence} Can you help me verify it?`,
      });
    } catch {
      setShareStatus("Sharing was cancelled.");
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-5 pb-12 sm:px-8">
      <header className="animate-rise pt-2 text-center">
        <p className="eyebrow justify-center">Message Check</p>
        <h1 className="display mt-4 text-balance text-[42px] sm:text-[56px]">Check a forwarded message.</h1>
        <p className="mx-auto mt-3 max-w-lg text-balance text-[20px] leading-relaxed text-olive-soft">
          Paste a WhatsApp or SMS message or a link, or check a screenshot. Pehchaan looks for warning signs before you act or share.
        </p>
      </header>

      <form onSubmit={onSubmit} className="surface space-y-4 p-6 sm:p-8" data-testid="forward-form">
        <label htmlFor={`${id}-text`} className="field-label">
          Paste the message or link
        </label>
        <textarea
          id={`${id}-text`}
          data-testid="forward-input"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setChecked(null);
            if (source === "shared") setSource("pasted");
          }}
          maxLength={MESSAGE_TEXT_MAX}
          rows={6}
          className="field"
          placeholder="For example: Your account will be blocked today. Update KYC at http://…"
        />
        {ocrNote && (
          <p data-testid="ocr-note" className="flex items-start gap-2 text-[16px] text-olive-soft">
            <Info size={17} className="mt-0.5 shrink-0" />
            {ocrNote}
          </p>
        )}
        <ScreenshotReader
          key={readerKey}
          onText={(words, poor) => {
            setChecked(null);
            if (!words.trim()) {
              setOcrNote("No words were found in the picture. Please type the main words you see.");
              return;
            }
            setText(words);
            setSource("screenshot-ocr");
            setOcrNote(
              poor
                ? "The picture was hard to read, so these words may be wrong. Please correct them or type the message yourself."
                : "Words read from your screenshot. Reading can make mistakes: compare them with the picture.",
            );
          }}
          onClear={() => setOcrNote(null)}
        />
        <p className="flex items-start gap-2 text-[16px] text-olive-soft">
          <Lock size={16} className="mt-0.5 shrink-0" />
          Checked on this phone. Links are never opened. Never type your OTP, PIN or passwords here.
        </p>
        <button type="submit" disabled={!text.trim()} data-testid="forward-check" className="btn btn-primary btn-lg">
          <ShieldCheck size={24} />
          Check
        </button>
      </form>

      {result && checked && (
        <div ref={resultRef} tabIndex={-1} className="space-y-6 outline-none" data-testid="forward-result" data-outcome={result.outcome}>
          <OutcomeCard outcome={result.outcome} />

          {result.evidence.length > 0 && (
            <section aria-labelledby={`${id}-ev`} className="surface p-6 sm:p-7">
              <h2 id={`${id}-ev`} className="text-[21px] font-semibold">
                What I found
              </h2>
              <ul className="mt-4 space-y-4" data-testid="forward-evidence">
                {result.evidence.map((e) => (
                  <li key={e.id} className={`border-l-[3px] py-1 pl-4 ${TONE_BAR[e.tone]}`}>
                    <p className="text-[19px] font-semibold text-olive">{e.title}</p>
                    {e.quote && <p className="mt-0.5 break-words text-[17px] text-olive">“{e.quote}”</p>}
                    <p className="mt-0.5 text-[17px] leading-relaxed text-olive-soft">{e.why}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {result.urls.length > 0 && (
            <section aria-labelledby={`${id}-links`} className="surface p-6 sm:p-7">
              <h2 id={`${id}-links`} className="flex items-center gap-2 text-[21px] font-semibold">
                <LinkIcon size={20} className="text-sage-700" />
                Links in the message
              </h2>
              <ul className="mt-3 space-y-3" data-testid="forward-links">
                {result.urls.map((u) => (
                  <li key={u.raw} className="rounded-2xl bg-cream p-4">
                    <p className="break-all font-mono text-[15px] text-olive">{u.displayHost ?? u.raw}</p>
                    <p className="mt-1 text-[15px] text-olive-soft">
                      {u.findings.length === 0
                        ? "Nothing unusual in how this address is written. That does not make the site safe."
                        : `${u.findings.length} thing${u.findings.length === 1 ? "" : "s"} to be careful about (listed above).`}{" "}
                      Not opened by Pehchaan.
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby={`${id}-text-checked`} className="surface overflow-hidden">
            <h2 id={`${id}-text-checked`} className="px-6 pb-1 pt-5 text-[19px] font-semibold">
              The message, with warning signs marked
            </h2>
            <div className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words px-6 pb-6 pt-2 text-[19px] leading-[1.7] text-olive">
              <HighlightedText text={checked.text} indicators={result.risk.indicators} />
            </div>
          </section>

          <section aria-labelledby={`${id}-next`} className="surface p-6 sm:p-7">
            <h2 id={`${id}-next`} className="text-[21px] font-semibold">
              What to do now
            </h2>
            <ul className="mt-3 space-y-2.5">
              {result.actions.map((a) => (
                <li key={a} className="flex items-start gap-3 text-[18px] leading-relaxed text-olive">
                  <Check size={19} className="mt-1 shrink-0 text-sage-700" />
                  {a}
                </li>
              ))}
            </ul>
            {shareSupported && (
              <button type="button" onClick={() => void shareResult(result)} data-testid="share-result" className="btn btn-soft mt-5">
                <Share size={20} />
                Ask someone you trust
              </button>
            )}
            {shareStatus && <p className="mt-2 text-[15px] text-olive-soft">{shareStatus}</p>}
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <CheckList title="What was checked" items={result.checked} done />
            <CheckList title="What could not be verified" items={result.notVerified} done={false} />
          </div>

          <ResourceList ids={result.resourceIds} />
        </div>
      )}

      {(text || checked) && (
        <button type="button" onClick={clearAll} data-testid="forward-clear" className="btn btn-secondary">
          <X size={20} />
          Clear everything
        </button>
      )}

      <section aria-labelledby={`${id}-trusted`} className="space-y-3 pt-4">
        <h2 id={`${id}-trusted`} className="text-[22px] font-semibold">
          Not sure? Ask someone you trust
        </h2>
        <TrustedContactCard />
      </section>

      <p className="surface-quiet p-6 text-[16px] leading-relaxed text-olive-soft">
        Pehchaan cannot read your WhatsApp chats and never runs in the background. It only checks what you paste, share or
        upload here. Results are warning signs, not fact-checks: Pehchaan does not confirm news or government announcements.
      </p>
    </div>
  );
}

function OutcomeCard({ outcome }: { outcome: MessageOutcome }) {
  const s = OUTCOME_STYLE[outcome];
  const copy = MESSAGE_OUTCOME_COPY[outcome];
  return (
    <div aria-live="polite" className={`animate-rise rounded-[28px] p-6 sm:p-8 ${s.card}`}>
      <p className={`flex items-center gap-3 text-[27px] font-semibold leading-tight sm:text-[30px] ${s.accent}`}>
        <s.Icon size={28} className="shrink-0" />
        {copy.title}
      </p>
      <p className="mt-3 text-[20px] leading-relaxed text-olive">{copy.sentence}</p>
    </div>
  );
}

function CheckList({ title, items, done }: { title: string; items: string[]; done: boolean }) {
  return (
    <section className="surface-quiet p-5">
      <h2 className="text-[18px] font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-2 text-[15px] leading-snug text-olive-soft">
            <span aria-hidden="true" className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${done ? "bg-sage-700 text-paper" : "bg-paper text-olive-soft"}`}>
              {done ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={2.6} />}
            </span>
            {i}
          </li>
        ))}
      </ul>
    </section>
  );
}
