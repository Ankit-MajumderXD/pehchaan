// On-device OCR with tesseract.js (English + Hindi). The worker and its WebAssembly core are served from
// this site (/vendor/tesseract); only the language data is downloaded from the jsDelivr CDN, once, when
// the person first asks for words to be read, and then kept in the browser's storage. Pictures never leave
// the device. Browser-only: import this from client components.

import type { Worker as TesseractWorker } from "tesseract.js";
import { OCR_LANGS, cleanOcrText } from "@/lib/ocr/text";

/** Approximate first-time download: OCR core (~3.9 MB) + English (~2.9 MB) + Hindi (~1.4 MB) language data. */
export const OCR_DOWNLOAD_BYTES = 3_900_000 + 2_952_873 + 1_389_692;

export type OcrProgress = { status: string; progress: number };
export type OcrResult = { text: string; confidence: number };

let workerPromise: Promise<TesseractWorker> | null = null;
let progressListener: ((p: OcrProgress) => void) | null = null;

function getWorker(): Promise<TesseractWorker> {
  workerPromise ??= (async () => {
    const { createWorker, OEM } = await import("tesseract.js");
    return createWorker(OCR_LANGS, OEM.LSTM_ONLY, {
      workerPath: "/vendor/tesseract/worker.min.js",
      corePath: "/vendor/tesseract/",
      workerBlobURL: false,
      logger: (m: OcrProgress) => progressListener?.({ status: m.status, progress: m.progress }),
    });
  })().catch((e) => {
    workerPromise = null;
    throw e;
  });
  return workerPromise;
}

/** Whether the OCR engine has been started in this page already (no new download needed). */
export function ocrIsLoaded(): boolean {
  return workerPromise !== null;
}

/** Read the words in an image. Starts (and downloads) the engine on first use. */
export async function readTextFromImage(image: HTMLCanvasElement | Blob, onProgress?: (p: OcrProgress) => void): Promise<OcrResult> {
  progressListener = onProgress ?? null;
  try {
    const worker = await getWorker();
    const { data } = await worker.recognize(image);
    return { text: cleanOcrText(data.text ?? ""), confidence: data.confidence };
  } finally {
    progressListener = null;
  }
}

/** Stop the OCR worker and free its memory. */
export async function terminateOcr(): Promise<void> {
  const p = workerPromise;
  workerPromise = null;
  if (!p) return;
  try {
    await (await p).terminate();
  } catch {
    // Ignore.
  }
}
