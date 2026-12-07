"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MEDIA_ACCEPT, validateMediaBytes, type MediaKind } from "@/lib/media/validate";
import { createFrameDeduper, planFrameTimes } from "@/lib/media/frames";
import { WHISPER_MODELS, createWhisperFileProvider, hasUncheckableScript, type WhisperFileProvider, type WhisperModel } from "@/lib/transcription/whisperProvider";
import { MODEL_CACHE_NAME, formatMegabytes, getModelBytes, type CacheLike, type FetchLike } from "@/lib/transcription/modelCache";
import type { TranscriptSegment } from "@/lib/transcription/types";
import type { EvidenceSource } from "@/lib/intelligence/timeline";
import { createBrowserWhisperEngine, whisperUnavailableReason } from "@/components/engines/whisperEngine";
import { readTextFromImage } from "@/components/engines/ocrEngine";
import { isPoorOcr } from "@/lib/ocr/text";
import { scoreText } from "@/lib/rules/score";
import { MediaPreview } from "@/components/intelligence/MediaPreview";
import { LiveTranscript } from "@/components/intelligence/LiveTranscript";
import { captureFrame, seekTo } from "./frameCapture";
import { MediaResults } from "./MediaResults";
import { AlertTriangle, Info, Mic, Upload, Video, X } from "@/components/icons";

type Loaded = { file: File; kind: MediaKind; format: string };
type SpeechPhase =
  | { name: "idle" }
  | { name: "downloading"; loaded: number; total: number | null }
  | { name: "preparing" }
  | { name: "transcribing"; percent: number }
  | { name: "done"; count: number }
  | { name: "cancelled" }
  | { name: "error"; message: string };
type FramePhase = { name: "idle" } | { name: "reading"; done: number; total: number } | { name: "done"; read: number; withText: number } | { name: "cancelled" } | { name: "error"; message: string };
type Lang = "en-IN" | "hi-IN" | "auto";

const noopSubscribe = () => () => {};

export function UploadMedia() {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const providerRef = useRef<WhisperFileProvider | null>(null);
  const downloadAbort = useRef<AbortController | null>(null);
  const framesCancelled = useRef(false);

  const whisperBlocked = useSyncExternalStore(noopSubscribe, whisperUnavailableReason, () => null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [decodable, setDecodable] = useState<boolean | null>(null);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState<WhisperModel>(WHISPER_MODELS[0]);
  const [lang, setLang] = useState<Lang>("auto");
  const [speech, setSpeech] = useState<SpeechPhase>({ name: "idle" });
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [frames, setFrames] = useState<FramePhase>({ name: "idle" });
  const [screenText, setScreenText] = useState<EvidenceSource[]>([]);

  // Free the speech model and stop any work when the page closes.
  useEffect(
    () => () => {
      downloadAbort.current?.abort();
      framesCancelled.current = true;
      void providerRef.current?.cancel().catch(() => {});
      providerRef.current?.dispose();
    },
    [],
  );

  async function choose(f: File | undefined) {
    if (inputRef.current) inputRef.current.value = "";
    if (!f) return;
    clearSession();
    const head = new Uint8Array(await f.slice(0, 32).arrayBuffer());
    const v = validateMediaBytes({ name: f.name, type: f.type, size: f.size }, head);
    if (!v.ok) return setError(v.error);
    setLoaded({ file: f, kind: v.kind, format: v.format });
  }

  function clearSession() {
    downloadAbort.current?.abort();
    framesCancelled.current = true;
    void providerRef.current?.cancel().catch(() => {});
    setLoaded(null);
    setDecodable(null);
    setDuration(0);
    setError(null);
    setSpeech({ name: "idle" });
    setSegments([]);
    setFrames({ name: "idle" });
    setScreenText([]);
  }

  async function transcribe() {
    if (!loaded) return;
    setSegments([]);
    const ac = new AbortController();
    downloadAbort.current = ac;
    try {
      if (!providerRef.current || providerRef.current.status === "not-loaded" || providerRef.current.status === "error") {
        setSpeech({ name: "downloading", loaded: 0, total: model.bytes });
        const cache: CacheLike | null = typeof caches !== "undefined" ? ((await caches.open(MODEL_CACHE_NAME)) as unknown as CacheLike) : null;
        const { bytes } = await getModelBytes({
          url: model.url,
          fetchImpl: fetch as unknown as FetchLike,
          cache,
          signal: ac.signal,
          expectedBytes: model.bytes,
          onProgress: (p) => setSpeech({ name: "downloading", loaded: p.loaded, total: p.total }),
        });
        setSpeech({ name: "preparing" });
        providerRef.current?.dispose();
        const provider = createWhisperFileProvider({ createEngine: createBrowserWhisperEngine });
        providerRef.current = provider;
        await provider.load(new File([bytes.slice().buffer as ArrayBuffer], `ggml-${model.id}.bin`));
      }
      setSpeech({ name: "transcribing", percent: 0 });
      const out = await providerRef.current!.transcribeFile(
        loaded.file,
        lang,
        (s) => setSegments((prev) => (prev.some((p) => p.id === s.id) ? prev : [...prev, s])),
        (percent) => setSpeech({ name: "transcribing", percent }),
      );
      if (out.length) setSegments(out);
      setSpeech({ name: "done", count: out.length });
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") return setSpeech({ name: "cancelled" });
      setSpeech({
        name: "error",
        message:
          e instanceof Error && /isolated|SharedArrayBuffer|WebAssembly|decode/i.test(e.message)
            ? e.message
            : "The speech in this file could not be transcribed in this browser. Nothing was analysed from the sound.",
      });
    }
  }

  async function cancelSpeech() {
    downloadAbort.current?.abort();
    await providerRef.current?.cancel().catch(() => {});
    setSpeech({ name: "cancelled" });
  }

  async function readFrames() {
    const video = mediaRef.current;
    if (!video || !loaded || loaded.kind !== "video") return;
    const times = planFrameTimes(duration, 5, 24);
    if (times.length === 0) return setFrames({ name: "error", message: "This video's length could not be read." });
    framesCancelled.current = false;
    video.pause();
    const dedupe = createFrameDeduper();
    const found: EvidenceSource[] = [];
    let read = 0;
    setScreenText([]);
    try {
      for (let i = 0; i < times.length; i++) {
        if (framesCancelled.current) return setFrames({ name: "cancelled" });
        setFrames({ name: "reading", done: i, total: times.length });
        if (!(await seekTo(video, times[i]))) continue;
        const frame = captureFrame(video);
        if (!frame || !dedupe.isNew(frame.hash)) continue;
        read++;
        const r = await readTextFromImage(frame.canvas);
        frame.canvas.width = 0; // release the pixels
        if (r.text && !isPoorOcr(r.text, r.confidence)) {
          found.push({ id: `frame-${times[i]}`, text: r.text, startMs: Math.round(times[i] * 1000), receivedAtMs: 0, origin: "screen" });
          setScreenText([...found]);
        }
      }
      setFrames({ name: "done", read, withText: found.length });
    } catch {
      setFrames({ name: "error", message: "Text in the video could not be read on this device." });
    }
  }

  const sources: EvidenceSource[] = useMemo(
    () => [...segments.map((s) => ({ ...s, origin: "speech" as const })), ...screenText].sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0)),
    [segments, screenText],
  );
  const speechIndicators = useMemo(() => scoreText(segments.map((s) => s.text).join("\n")).indicators, [segments]);
  const busy = speech.name === "downloading" || speech.name === "preparing" || speech.name === "transcribing" || frames.name === "reading";

  return (
    <div className="space-y-6">
      {!loaded ? (
        <section className="surface p-5 sm:p-7">
          <label
            htmlFor={`${id}-file`}
            className="flex min-h-56 cursor-pointer flex-col items-center justify-center gap-4 rounded-[24px] border-2 border-dashed border-sage-300 bg-cream px-6 py-10 text-center transition-colors focus-within:border-sage-700 hover:bg-sage-50/60"
          >
            <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-full bg-sage-700 text-paper">
              <Upload size={26} />
            </span>
            <span className="text-[23px] font-semibold text-olive">Choose a recording or video</span>
            <span className="text-[17px] text-olive-soft">MP3, WAV, M4A or WebM audio; MP4 or WebM video. Up to 100 MB.</span>
            <input ref={inputRef} id={`${id}-file`} data-testid="media-input" type="file" accept={MEDIA_ACCEPT} className="sr-only" onChange={(e) => void choose(e.target.files?.[0])} />
          </label>
          {error && (
            <p role="alert" data-testid="media-error" className="notice-warm mt-4 flex items-start gap-3 p-4 text-[18px]">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-peach-700" />
              {error}
            </p>
          )}
        </section>
      ) : (
        <>
          <section className="surface space-y-4 p-5 sm:p-7" data-testid="media-loaded">
            <MediaPreview
              ref={mediaRef}
              file={loaded.file}
              kind={loaded.kind}
              onReady={(r) => {
                setDecodable(r.ok);
                if (r.ok) setDuration(Number.isFinite(r.duration) ? r.duration : 0);
              }}
            />
            <p className="flex flex-wrap items-center justify-between gap-2 text-[16px] text-olive-soft">
              <span className="truncate font-medium text-olive">{loaded.file.name}</span>
              <span>
                {loaded.format} {loaded.kind} · {formatMegabytes(loaded.file.size)}
                {duration > 0 && ` · ${Math.floor(duration / 60)}:${String(Math.floor(duration % 60)).padStart(2, "0")}`}
              </span>
            </p>
            {decodable === false && (
              <p role="alert" data-testid="media-undecodable" className="notice-warm p-4 text-[17px]">
                This browser cannot play this file, so it cannot be analysed here. Try converting it to MP3 or MP4, or open it in Chrome.
              </p>
            )}
          </section>

          {decodable !== false && (
            <section aria-labelledby={`${id}-speech`} className="surface space-y-4 p-6 sm:p-7">
              <h2 id={`${id}-speech`} className="flex items-center gap-3 text-[21px] font-semibold">
                <span className="icon-tile"><Mic size={20} /></span>
                Speech in this {loaded.kind === "video" ? "video" : "recording"}
              </h2>
              {whisperBlocked ? (
                <p className="notice-warm p-4 text-[17px]" data-testid="whisper-unavailable">
                  {whisperBlocked} The speech in this file was not analysed.
                </p>
              ) : (
                <SpeechControls
                  model={model}
                  setModel={setModel}
                  lang={lang}
                  setLang={setLang}
                  phase={speech}
                  disabled={busy}
                  onStart={() => void transcribe()}
                  onCancel={() => void cancelSpeech()}
                />
              )}
            </section>
          )}

          {decodable !== false && loaded.kind === "video" && (
            <section aria-labelledby={`${id}-frames`} className="surface space-y-3 p-6 sm:p-7">
              <h2 id={`${id}-frames`} className="flex items-center gap-3 text-[21px] font-semibold">
                <span className="icon-tile"><Video size={20} /></span>
                Text shown in the video
              </h2>
              <p className="text-[17px] leading-relaxed text-olive-soft">
                Looks at up to 24 stills, at least 5 seconds apart, and reads any words on screen (payment instructions, fake alerts).
                Repeated pictures are skipped.
              </p>
              {frames.name === "reading" ? (
                <div className="space-y-2">
                  <Progress value={frames.done} max={frames.total} label={`Reading still ${frames.done + 1} of ${frames.total}`} />
                  <button type="button" onClick={() => (framesCancelled.current = true)} className="btn btn-ghost min-h-12 text-[17px]">Cancel</button>
                </div>
              ) : (
                <button type="button" onClick={() => void readFrames()} disabled={busy || duration <= 0} data-testid="read-frames" className="btn btn-soft">
                  Read text in the video
                </button>
              )}
              {frames.name === "done" && (
                <p role="status" className="text-[16px] text-olive-soft">
                  Read {frames.read} different still{frames.read === 1 ? "" : "s"}; {frames.withText === 0 ? "no readable text found." : `text found in ${frames.withText}.`}
                </p>
              )}
              {frames.name === "cancelled" && <p className="text-[16px] text-olive-soft">Stopped. Only the stills read so far are included.</p>}
              {frames.name === "error" && <p role="alert" className="notice-warm p-3 text-[16px]">{frames.message}</p>}
              <p className="text-[15px] text-olive-soft">The first time, your browser downloads the text reader (about 8 MB). Stills are never saved.</p>
            </section>
          )}

          {(segments.length > 0 || speech.name === "transcribing") && (
            <LiveTranscript
              title="What was said"
              segments={segments}
              committedIndicators={speechIndicators}
              partialIndicators={speechIndicators}
              live={speech.name === "transcribing"}
              emptyText="Words will appear here as they are transcribed."
              footnote="Transcribed on this device. Transcripts can contain mistakes and are not saved."
            />
          )}

          {segments.some((seg) => hasUncheckableScript(seg.text)) && (
            <p role="alert" data-testid="script-warning" className="notice-warm flex items-start gap-3 p-4 text-[17px] leading-relaxed">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-peach-700" />
              <span>
                The speech model wrote some of this in Urdu script. Pehchaan can only check English and Hindi written in Devanagari, so
                warning signs in those parts may be missed. Listen to the recording yourself, or use the Call Coach with Hindi selected.
              </span>
            </p>
          )}

          {(segments.length > 0 || screenText.length > 0 || speech.name === "done" || frames.name === "done") && (
            <MediaResults sources={sources} heardSpeech={segments.length > 0} />
          )}

          <button type="button" onClick={clearSession} data-testid="media-clear" className="btn btn-secondary">
            <X size={20} />
            Remove file and clear results
          </button>
        </>
      )}

      <p className="flex items-start gap-2 text-[15px] leading-relaxed text-olive-soft">
        <Info size={16} className="mt-0.5 shrink-0" />
        Your file stays on this device: it is not uploaded or saved, and it is cleared when you remove it or close the page. The speech model
        and text reader are downloaded once (not your file) and kept in your browser so they work faster next time.
      </p>
    </div>
  );
}

function SpeechControls(props: {
  model: WhisperModel;
  setModel: (m: WhisperModel) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  phase: SpeechPhase;
  disabled: boolean;
  onStart: () => void;
  onCancel: () => void;
}) {
  const { phase } = props;
  const running = phase.name === "downloading" || phase.name === "preparing" || phase.name === "transcribing";
  return (
    <div className="space-y-4">
      <p className="text-[17px] leading-relaxed text-olive-soft">
        Transcribed on this device with an open speech model (Whisper). Your file is not uploaded. The model is downloaded once, only when you tap below.
      </p>
      {!running && (
        <>
          <fieldset>
            <legend className="mb-2 text-[16px] font-medium text-olive">Speech model</legend>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
              {WHISPER_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={props.model.id === m.id}
                  onClick={() => props.setModel(m)}
                  className={`rounded-2xl border p-4 text-left transition-colors ${props.model.id === m.id ? "border-sage-700 bg-sage-50" : "border-line-strong hover:bg-cream"}`}
                >
                  <span className="block text-[17px] font-semibold text-olive">{m.label}</span>
                  <span className="block text-[15px] text-olive-soft">
                    {formatMegabytes(m.bytes)} download. {m.note}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          <div>
            <p id="media-lang" className="mb-2 text-[16px] font-medium text-olive">Language spoken</p>
            <div role="radiogroup" aria-labelledby="media-lang" className="segmented grid-cols-3">
              {(
                [
                  ["auto", "Detect"],
                  ["en-IN", "English"],
                  ["hi-IN", "Hindi"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={props.lang === v} onClick={() => props.setLang(v)} className="segment text-[17px]">
                  {l}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={props.onStart} disabled={props.disabled} data-testid="transcribe" className="btn btn-primary">
            {phase.name === "done" || phase.name === "cancelled" || phase.name === "error" ? "Transcribe again" : `Download model (${formatMegabytes(props.model.bytes)}) and transcribe`}
          </button>
          <p className="text-[14px] text-olive-soft">
            Downloaded from Hugging Face (the model&apos;s public host) and stored in this browser. You can remove it by clearing this site&apos;s data.
            If it is already stored, nothing is downloaded.
          </p>
        </>
      )}
      {phase.name === "downloading" && (
        <Progress
          value={phase.loaded}
          max={phase.total ?? props.model.bytes}
          label={`Downloading the speech model: ${formatMegabytes(phase.loaded)} of ${formatMegabytes(phase.total ?? props.model.bytes)}`}
        />
      )}
      {phase.name === "preparing" && <p role="status" className="text-[17px] text-olive">Preparing the speech model…</p>}
      {phase.name === "transcribing" && <Progress value={phase.percent} max={100} label={`Transcribing on this device: ${Math.round(phase.percent)}%`} />}
      {running && (
        <button type="button" onClick={props.onCancel} data-testid="cancel-transcribe" className="btn btn-ghost min-h-12 text-[17px]">
          Cancel
        </button>
      )}
      {phase.name === "done" && (
        <p role="status" className="text-[16px] text-olive-soft">
          {phase.count === 0 ? "No speech was found in this file." : `Transcribed ${phase.count} part${phase.count === 1 ? "" : "s"}.`}
        </p>
      )}
      {phase.name === "cancelled" && <p className="text-[16px] text-olive-soft">Cancelled. Nothing more was processed.</p>}
      {phase.name === "error" && (
        <p role="alert" data-testid="transcribe-error" className="notice-warm p-4 text-[16px]">
          {phase.message}
        </p>
      )}
    </div>
  );
}

function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div role="status">
      <p className="text-[16px] text-olive">{label}</p>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="mt-2 h-2.5 overflow-hidden rounded-full bg-sage-50">
        <div className="h-full rounded-full bg-sage-500 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
