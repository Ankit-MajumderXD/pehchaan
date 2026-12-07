"use client";

import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from "react";
import {
  ACCEPT_ATTRIBUTE,
  UNSUPPORTED_MESSAGE,
  formatBytes,
  sniffImageFormat,
  validateImageFile,
  type ImageFormat,
} from "@/lib/image/validate";
import { formatExifDate, readImageMetadata, editingSoftware, type ImageMetadata } from "@/lib/image/metadata";
import { OUTCOME_COPY, SAMPLE_PICTURE_TEXT, assessImage, type ImageAssessment, type ImageOutcome, type ReasonTone, type TextSource } from "@/lib/image/assess";
import { AlertTriangle, Camera, Check, Info, Lock, Phone, ShieldCheck, X } from "@/components/icons";
import { OCR_DOWNLOAD_BYTES, readTextFromImage } from "@/components/engines/ocrEngine";
import { isPoorOcr } from "@/lib/ocr/text";
import { formatMegabytes } from "@/lib/transcription/modelCache";

// Image Trust Check. The picture is read in this browser only: never uploaded, never saved.

const TEXT_MAX_LENGTH = 3000;

type Loaded = {
  url: string;
  name: string;
  size: number;
  format: ImageFormat;
  width: number;
  height: number;
  metadata: ImageMetadata;
};

type TextDetectorLike = { detect: (img: HTMLImageElement) => Promise<{ rawValue: string }[]> };

/** Chrome's experimental on-device text reader, if this browser has it switched on. Usually it does not. */
function getTextDetector(): TextDetectorLike | null {
  const Ctor = (globalThis as { TextDetector?: new () => TextDetectorLike }).TextDetector;
  if (typeof Ctor !== "function") return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function loadDimensions(url: string): Promise<{ img: HTMLImageElement; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ img, width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("decode"));
    img.src = url;
  });
}

export function ImageCheck() {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [text, setText] = useState("");
  const [textSource, setTextSource] = useState<TextSource>("none");
  const [ocrNote, setOcrNote] = useState<string>("");
  const [assessment, setAssessment] = useState<ImageAssessment | null>(null);
  const [isSample, setIsSample] = useState(false);
  const fileRef = useRef<File | null>(null);
  const [canReadLocally, setCanReadLocally] = useState(false);
  const [reading, setReading] = useState(false);

  // Release the preview's object URL when it is replaced or the page closes.
  useEffect(() => {
    if (!loaded) return;
    const url = loaded.url;
    return () => URL.revokeObjectURL(url);
  }, [loaded]);

  const handleFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setAssessment(null);
    const valid = validateImageFile({ name: file.name, type: file.type, size: file.size });
    if (!valid.ok) {
      setError(valid.error);
      return;
    }
    setBusy(true);
    let url: string | null = null;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sniffed = sniffImageFormat(bytes);
      if (!sniffed) throw new Error(UNSUPPORTED_MESSAGE);
      url = URL.createObjectURL(file);
      const { img, width, height } = await loadDimensions(url).catch(() => {
        throw new Error("This picture could not be opened. It may be damaged. Please try another.");
      });
      const metadata = readImageMetadata(bytes, sniffed);
      setLoaded({ url, name: file.name.slice(0, 120), size: file.size, format: sniffed, width, height, metadata });
      url = null; // now owned by state; revoked by the effect above
      setText("");
      setTextSource("none");
      setIsSample(false);

      fileRef.current = file;
      const detector = getTextDetector();
      if (!detector) {
        setCanReadLocally(true);
        setOcrNote(`Tap "Read the words on this phone" (downloads the text reader once, about ${formatMegabytes(OCR_DOWNLOAD_BYTES)}), or type the main words you see.`);
      } else {
        setOcrNote("Reading words in the picture on this phone…");
        try {
          const found = await detector.detect(img);
          const words = found.map((f) => f.rawValue).join("\n").trim().slice(0, TEXT_MAX_LENGTH);
          if (words) {
            setText((current) => (current ? current : words));
            setTextSource((current) => (current === "none" ? "browser" : current));
            setOcrNote("Your browser read these words. It can make mistakes: check them against the picture.");
          } else {
            setOcrNote("No words were found automatically. Type the main words you see.");
          }
        } catch {
          setOcrNote("Words could not be read automatically. Please type the main words you see.");
        }
      }
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : UNSUPPORTED_MESSAGE);
    } finally {
      if (url) URL.revokeObjectURL(url);
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }, []);

  function onDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length > 1) {
      setError("Please check one picture at a time.");
      return;
    }
    void handleFile(e.dataTransfer.files[0]);
  }

  function runCheck() {
    setAssessment(assessImage({ text, textSource: text.trim() ? textSource : "none", metadata: loaded?.metadata ?? null }));
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  function applySample() {
    setText(SAMPLE_PICTURE_TEXT);
    setTextSource("typed");
    setIsSample(true);
    setAssessment(null);
  }

  async function readLocally() {
    const f = fileRef.current;
    if (!f) return;
    setReading(true);
    try {
      const r = await readTextFromImage(f);
      if (!r.text) {
        setOcrNote("No words were found automatically. Type the main words you see.");
      } else {
        setText((current) => (current ? current : r.text));
        setTextSource((current) => (current === "none" ? "browser" : current));
        setOcrNote(
          isPoorOcr(r.text, r.confidence)
            ? "The picture was hard to read, so these words may be wrong. Please correct them."
            : "Words read on this phone. Reading can make mistakes: check them against the picture.",
        );
        setCanReadLocally(false);
      }
    } catch {
      setOcrNote("Words could not be read on this phone. Please type the main words you see.");
    } finally {
      setReading(false);
    }
  }

  function reset() {
    fileRef.current = null;
    setCanReadLocally(false);
    setLoaded(null);
    setText("");
    setTextSource("none");
    setAssessment(null);
    setError(null);
    setOcrNote("");
    setIsSample(false);
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-5 pb-12 sm:px-8">
      <div className="animate-rise pt-2 text-center">
        <p className="eyebrow justify-center">Image Trust Check</p>
        <h1 className="display mt-4 text-balance text-[42px] sm:text-[54px]">Got a picture asking for money or details?</h1>
        <p className="mx-auto mt-3 max-w-lg text-balance text-[20px] leading-relaxed text-olive-soft">
          Review a screenshot, notice or payment picture for common warning signs before you act.
        </p>
      </div>

      {!loaded && (
        <section className="surface p-5 sm:p-7" aria-labelledby={`${id}-upload`}>
          <h2 id={`${id}-upload`} className="sr-only">Choose a picture</h2>
          <label
            htmlFor={`${id}-file`}
            data-testid="image-dropzone"
            data-dragging={dragging || undefined}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex min-h-64 cursor-pointer flex-col items-center justify-center gap-4 rounded-[24px] border-2 border-dashed px-6 py-10 text-center transition-colors focus-within:border-sage-700 focus-within:ring-4 focus-within:ring-sage-300/40 ${
              dragging ? "border-sage-700 bg-sage-50" : "border-sage-300 bg-cream hover:bg-sage-50/60"
            }`}
          >
            <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-sage-700 text-paper">
              <Camera size={28} />
            </span>
            <span className="text-[23px] font-semibold text-olive">{busy ? "Opening the picture…" : "Choose a picture"}</span>
            <span className="text-[17px] text-olive-soft">or drag and drop it here. JPG, PNG or WebP, up to 10 MB.</span>
            <input
              ref={inputRef}
              id={`${id}-file`}
              data-testid="image-input"
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              className="sr-only"
              disabled={busy}
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
          </label>
          {error && (
            <p role="alert" data-testid="image-error" className="notice-warm mt-4 flex items-start gap-3 p-4 text-[18px]">
              <AlertTriangle size={22} className="mt-0.5 shrink-0 text-peach-700" />
              {error}
            </p>
          )}
          <PrivacyNote />
        </section>
      )}

      {loaded && (
        <>
          <section className="surface overflow-hidden" aria-labelledby={`${id}-preview`} data-testid="image-preview">
            <h2 id={`${id}-preview`} className="sr-only">Your picture</h2>
            <div className="grid gap-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="flex items-center justify-center bg-cream-deep p-4">
                {/* A local blob preview: next/image cannot optimise it, and it must never leave the browser. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={loaded.url} alt="The picture you chose" className="max-h-80 w-auto max-w-full rounded-xl object-contain" />
              </div>
              <FileFacts loaded={loaded} />
            </div>
          </section>

          <section className="surface space-y-4 p-5 sm:p-7" aria-labelledby={`${id}-words`}>
            <h2 id={`${id}-words`} className="field-label">
              Words in the picture
            </h2>
            <p data-testid="ocr-status" className="flex items-start gap-2 text-[17px] text-olive-soft">
              <Info size={18} className="mt-1 shrink-0" />
              {ocrNote}
            </p>
            {canReadLocally && !text && (
              <button type="button" onClick={() => void readLocally()} disabled={reading} data-testid="image-ocr" className="btn btn-soft">
                {reading ? "Reading the words…" : "Read the words on this phone"}
              </button>
            )}
            <label htmlFor={`${id}-text`} className="sr-only">
              Type the main words you see in the picture
            </label>
            <textarea
              id={`${id}-text`}
              data-testid="image-text"
              value={text}
              maxLength={TEXT_MAX_LENGTH}
              rows={5}
              className="field"
              placeholder="For example: Your account will be blocked today. Update KYC now…"
              onChange={(e) => {
                setText(e.target.value);
                setTextSource("typed");
                setIsSample(false);
                setAssessment(null);
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={applySample} data-testid="image-sample" className="link inline-flex min-h-16 items-center text-[18px]">
                Try example words
              </button>
              {isSample && <span className="badge badge-sim">Simulated</span>}
            </div>
            <p className="flex items-start gap-2 text-[17px] text-olive-soft">
              <Lock size={17} className="mt-1 shrink-0" />
              Never type your OTP, PIN or passwords here.
            </p>
            <button type="button" onClick={runCheck} data-testid="image-check-run" className="btn btn-primary btn-lg">
              <ShieldCheck size={24} />
              Check this picture
            </button>
          </section>

          {assessment && (
            <div ref={resultRef} tabIndex={-1} style={{ outline: "none" }} className="space-y-6">
              <ResultCard assessment={assessment} checks={checksPerformed(loaded, text, textSource)} />
            </div>
          )}

          <button type="button" onClick={reset} data-testid="image-reset" className="btn btn-secondary">
            <X size={22} />
            Remove picture and start over
          </button>
          <PrivacyNote />
        </>
      )}
    </div>
  );
}

function PrivacyNote() {
  return (
    <p className="mt-4 flex items-start gap-2 text-[16px] text-olive-soft">
      <Lock size={16} className="mt-1 shrink-0" />
      Your picture stays on this phone. It is not uploaded or saved, and it is cleared when you start over or close the page.
    </p>
  );
}

function FileFacts({ loaded }: { loaded: Loaded }) {
  const m = loaded.metadata;
  const camera = [m.make, m.model].filter(Boolean).join(" ");
  const editor = editingSoftware(m);
  const rows: [string, string][] = [
    ["Type", loaded.format === "WEBP" ? "WebP" : loaded.format],
    ["Size", formatBytes(loaded.size)],
    ["Dimensions", `${loaded.width} × ${loaded.height} pixels`],
    ["Camera details", m.hasExif ? camera || "Not recorded" : "None in file"],
  ];
  if (m.dateTaken) rows.push(["Date recorded", formatExifDate(m.dateTaken)]);
  if (m.software) rows.push(["Saved by", editor ?? m.software]);
  rows.push(["Location data", m.hasLocation ? "In file (hidden)" : "None found"]);
  return (
    <dl data-testid="image-facts" className="divide-y divide-line px-5 py-3 text-[17px]">
      <div className="py-2">
        <dt className="sr-only">File name</dt>
        <dd className="truncate font-semibold text-olive" title={loaded.name}>{loaded.name}</dd>
      </div>
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2">
          <dt className="text-olive-soft">{k}</dt>
          <dd className="text-right font-medium text-olive">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const OUTCOME_STYLES: Record<ImageOutcome, { card: string; accent: string }> = {
  NO_STRONG_SIGNS: { card: "bg-sage-50", accent: "text-sage-ink" },
  NEEDS_VERIFICATION: { card: "bg-peach-50", accent: "text-peach-700" },
  HIGH_CONCERN: { card: "bg-terra-50", accent: "text-terra-ink" },
};

const TONE_STYLES: Record<ReasonTone, string> = {
  red: "border-terracotta",
  amber: "border-peach-400",
  neutral: "border-sage-300",
};

type CheckRow = { label: string; done: boolean; note: string };

/** What this check did and did not do, in plain words. Describes the existing checks only. */
function checksPerformed(loaded: Loaded | null, text: string, textSource: TextSource): CheckRow[] {
  const hasWords = text.trim().length > 0;
  return [
    {
      label: "Words checked for scam signs",
      done: hasWords,
      note: hasWords ? (textSource === "browser" ? "Read by your browser, then checked" : "The words you typed") : "No words to check",
    },
    {
      label: "Picture details read",
      done: Boolean(loaded),
      note: loaded ? "File type, size, camera and editing details" : "No picture",
    },
    { label: "Real, edited or AI-made?", done: false, note: "This check cannot tell" },
    { label: "Search for the picture online", done: false, note: "Not done: your picture never leaves this phone" },
  ];
}

function ResultCard({ assessment, checks }: { assessment: ImageAssessment; checks: CheckRow[] }) {
  const copy = OUTCOME_COPY[assessment.outcome];
  const style = OUTCOME_STYLES[assessment.outcome];
  const Icon = assessment.outcome === "NO_STRONG_SIGNS" ? Info : AlertTriangle;
  return (
    <section data-testid="image-result" data-outcome={assessment.outcome} aria-live="polite" className="space-y-6">
      <div className={`animate-rise rounded-[28px] p-6 sm:p-8 ${style.card}`}>
        <p className={`flex items-center gap-3 text-[26px] font-semibold leading-tight sm:text-[30px] ${style.accent}`}>
          <Icon size={28} className="shrink-0" />
          {copy.title}
        </p>
        <p className="mt-3 text-[20px] leading-relaxed text-olive">{copy.sentence}</p>
      </div>

      {assessment.reasons.length > 0 && (
        <div className="surface p-6 sm:p-7">
          <h2 className="text-[21px] font-semibold">Why</h2>
          <ul className="mt-4 space-y-4" data-testid="image-reasons">
            {assessment.reasons.map((r) => (
              <li key={r.id} data-reason={r.id} className={`border-l-[3px] py-1 pl-4 ${TONE_STYLES[r.tone]}`}>
                <p className="text-[20px] font-semibold text-olive">{r.title}</p>
                {r.quotes.length > 0 && (
                  <p className="mt-1 text-[18px] text-olive">Found: {r.quotes.map((q) => `“${q}”`).join(", ")}</p>
                )}
                <p className="mt-1 text-[18px] leading-relaxed text-olive-soft">{r.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="surface p-6 sm:p-7">
        <h2 className="text-[21px] font-semibold">What to do</h2>
        <ul className="mt-4 space-y-3" data-testid="image-guidance">
          {assessment.guidance.map((g) => (
            <li key={g} className="flex items-start gap-3 text-[18px] leading-relaxed text-olive">
              <Check size={20} className="mt-1 shrink-0 text-sage-700" />
              {g}
            </li>
          ))}
        </ul>
        <a href="tel:1930" className="btn btn-primary mt-5">
          <Phone size={22} />
          Call 1930 (cyber fraud helpline)
        </a>
      </div>

      <div className="surface-quiet p-6" data-testid="image-checks">
        <h2 className="text-[19px] font-semibold">What was checked</h2>
        <ul className="mt-3 space-y-2.5">
          {checks.map((c) => (
            <li key={c.label} className="flex items-start gap-3 text-[17px] leading-snug">
              <span
                aria-hidden="true"
                className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${c.done ? "bg-sage-700 text-paper" : "bg-paper text-olive-soft"}`}
              >
                {c.done ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={2.6} />}
              </span>
              <span>
                <span className="font-semibold text-olive">{c.label}</span>
                <span className="sr-only">{c.done ? ": done." : ": not done."}</span>
                <span className="block text-olive-soft">{c.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="surface-quiet p-6" data-testid="image-limitations">
        <h2 className="text-[19px] font-semibold">What this check cannot do</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[16px] leading-relaxed text-olive-soft">
          {assessment.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
