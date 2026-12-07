"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ACCEPT_ATTRIBUTE, UNSUPPORTED_MESSAGE, sniffImageFormat, validateImageFile } from "@/lib/image/validate";
import { isPoorOcr } from "@/lib/ocr/text";
import { formatMegabytes } from "@/lib/transcription/modelCache";
import { OCR_DOWNLOAD_BYTES, ocrIsLoaded, readTextFromImage, type OcrProgress } from "@/components/engines/ocrEngine";
import { AlertTriangle, Camera, Lock, X } from "@/components/icons";

type Props = {
  /** Called with the words read from the picture. poor = the reader probably struggled. */
  onText: (text: string, poor: boolean) => void;
  onClear?: () => void;
};

/** Choose a screenshot, preview it, and read its words on this device. The picture is never uploaded. */
export function ScreenshotReader({ onText, onClear }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [reading, setReading] = useState(false);

  // Release the preview when it is replaced or the page closes.
  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  async function choose(f: File | undefined) {
    if (inputRef.current) inputRef.current.value = "";
    if (!f) return;
    setError(null);
    const named = validateImageFile({ name: f.name, type: f.type, size: f.size });
    if (!named.ok) return setError(named.error);
    const head = new Uint8Array(await f.slice(0, 16).arrayBuffer());
    if (!sniffImageFormat(head)) return setError(UNSUPPORTED_MESSAGE);
    setFile(f);
    setUrl(URL.createObjectURL(f));
  }

  async function read() {
    if (!file) return;
    setReading(true);
    setError(null);
    try {
      const r = await readTextFromImage(file, setProgress);
      onText(r.text, isPoorOcr(r.text, r.confidence));
    } catch {
      setError("The words could not be read on this device. Please type the main words from the picture instead.");
    } finally {
      setReading(false);
      setProgress(null);
    }
  }

  function clear() {
    setFile(null);
    setUrl(null);
    setError(null);
    onClear?.();
  }

  const pct = progress ? Math.round(progress.progress * 100) : 0;

  return (
    <div className="space-y-3">
      {!url ? (
        <label
          htmlFor={`${id}-shot`}
          className="flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-full border-2 border-dashed border-sage-300 px-5 text-[19px] font-medium text-olive transition-colors focus-within:border-sage-700 hover:bg-sage-50"
        >
          <Camera size={20} className="text-sage-700" />
          Check a screenshot instead
          <input ref={inputRef} id={`${id}-shot`} data-testid="screenshot-input" type="file" accept={ACCEPT_ATTRIBUTE} className="sr-only" onChange={(e) => void choose(e.target.files?.[0])} />
        </label>
      ) : (
        <div className="flex items-start gap-4 rounded-[22px] bg-cream p-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, never uploaded */}
          <img src={url} alt="Your screenshot" className="h-28 w-auto max-w-[40%] rounded-xl object-contain" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="truncate text-[16px] font-medium text-olive">{file?.name}</p>
            <button type="button" onClick={() => void read()} disabled={reading} data-testid="read-screenshot" className="btn btn-soft min-h-12 w-auto px-5 text-[17px]">
              {reading ? (progress?.status === "recognizing text" ? `Reading… ${pct}%` : "Getting ready…") : "Read the words"}
            </button>
            <button type="button" onClick={clear} className="flex min-h-11 items-center gap-1 text-[15px] text-olive-soft hover:text-olive">
              <X size={14} /> Remove picture
            </button>
          </div>
        </div>
      )}
      {url && !ocrIsLoaded() && !reading && (
        <p className="text-[15px] leading-snug text-olive-soft">
          The first time, your browser downloads the text reader (about {formatMegabytes(OCR_DOWNLOAD_BYTES)}). The picture itself stays on this phone.
        </p>
      )}
      {error && (
        <p role="alert" className="notice-warm flex items-start gap-2 p-3 text-[16px]">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-peach-700" />
          {error}
        </p>
      )}
      <p className="flex items-start gap-2 text-[14px] text-olive-soft">
        <Lock size={14} className="mt-0.5 shrink-0" />
        Screenshots are read on this device and cleared when you remove them or close the page.
      </p>
    </div>
  );
}
