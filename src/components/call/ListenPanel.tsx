"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { callReducer, initialCallState } from "@/lib/call/session";
import { DEMO_SCRIPTS, getDemoScript } from "@/lib/call/demoScripts";
import { scoreText } from "@/lib/rules/score";
import { SPEECH_LANGUAGES, type SpeechLanguage } from "@/lib/call/recognition";
import { describeMeterFailure } from "@/lib/audio/micMeter";
import { deriveOrbState } from "@/lib/orb/orbModel";
import { stopSpeaking } from "@/lib/speech";
import { FluidOrb } from "@/components/orb/FluidOrb";
import { allSegments } from "@/lib/transcription/segments";
import { buildTimeline, currentAlert } from "@/lib/intelligence/timeline";
import { LiveTranscript } from "@/components/intelligence/LiveTranscript";
import { SafetyAlert } from "@/components/intelligence/SafetyAlert";
import { DetectionTimeline } from "@/components/intelligence/DetectionTimeline";
import { useLiveTranscription } from "./useLiveTranscription";
import { useMicLevel } from "./useMicLevel";
import { CoachCard } from "./CoachCard";
import { AlertTriangle, MessageSquare, Mic, Play, Square } from "@/components/icons";

/** Time between lines of a simulated call. */
const DEMO_LINE_MS = 2800;
/** How long the orb shows "Checking the conversation..." after listening stops. */
const PROCESSING_MS = 1100;

const UNSUPPORTED_MESSAGE =
  "This browser cannot listen to calls. Try a simulated call below, or paste a message instead.";

/** Wall-clock time, for measuring when simulated lines arrive (called only from handlers and timers). */
const nowMs = () => Date.now();

/** Browser errors that mean the microphone itself cannot be used. */
const BLOCKED_CODES = new Set(["not-allowed", "service-not-allowed", "audio-capture"]);

type Props = {
  /** False when the "paste a message" view is open: listening and simulated calls pause. */
  active: boolean;
  onPasteInstead: () => void;
};

export function ListenPanel({ active, onPasteInstead }: Props) {
  const [state, dispatch] = useReducer(callReducer, initialCallState);
  const [lang, setLang] = useState<SpeechLanguage>("en-IN");
  const [blocked, setBlocked] = useState(false);
  const [processing, setProcessing] = useState(false);
  const meter = useMicLevel();
  const langRef = useRef(lang);
  /** Some phones cannot share the microphone between speech-to-text and the sound meter. */
  const meterRetried = useRef(false);
  const demoStartedAt = useRef(0);

  const mic = useLiveTranscription({
    onSegment: (segment) => dispatch({ type: "SEGMENT", segment }),
    onError: (message, code) => {
      if (code === "audio-capture" && meter.active && !meterRetried.current) {
        // Give the microphone to speech-to-text alone and try once more, quietly.
        meterRetried.current = true;
        meter.stop();
        if (mic.start(langRef.current)) return;
      }
      meter.stop();
      if (BLOCKED_CODES.has(code)) setBlocked(true);
      dispatch({ type: "ERROR", message });
    },
  });

  const finalText = state.lines.join("\n");
  const fullText = [finalText, state.interim].filter(Boolean).join("\n");
  // Scored locally, in this browser. Nothing is sent anywhere.
  const result = useMemo(() => scoreText(fullText), [fullText]);
  const finalIndicators = useMemo(() => scoreText(finalText).indicators, [finalText]);
  const hasWords = fullText.trim().length > 0;
  const segments = allSegments(state.transcript);
  const timeline = useMemo(
    () => buildTimeline(allSegments(state.transcript).map((s) => ({ ...s, origin: "speech" as const }))),
    [state.transcript],
  );
  const alert = hasWords ? currentAlert(result, fullText) : null;

  // Play the next line of a simulated call.
  useEffect(() => {
    if (state.source !== "demo" || !state.running) return;
    const id = window.setTimeout(() => dispatch({ type: "DEMO_NEXT", atMs: nowMs() - demoStartedAt.current }), DEMO_LINE_MS);
    return () => window.clearTimeout(id);
  }, [state.source, state.running, state.lines.length]);

  // Leaving this view stops the microphone and any simulated call. The words stay on screen.
  const { stop: stopMic } = mic;
  const { stop: stopMeter } = meter;
  useEffect(() => {
    if (active) return;
    stopMic();
    stopMeter();
    dispatch({ type: "STOP" });
  }, [active, stopMic, stopMeter]);

  // The short "checking" moment ends by itself.
  useEffect(() => {
    if (!processing) return;
    const id = window.setTimeout(() => setProcessing(false), PROCESSING_MS);
    return () => window.clearTimeout(id);
  }, [processing]);

  const listening = state.running && state.source === "mic";
  const demoPlaying = state.running && state.source === "demo";
  const demo = state.demoId ? getDemoScript(state.demoId) : undefined;

  const orb = deriveOrbState({
    supported: mic.supported,
    blocked,
    listening,
    simulating: demoPlaying,
    meterActive: meter.active,
    voice: meter.voice,
    processing,
    risk: hasWords ? result.riskLevel : null,
  });

  async function startListening() {
    // "Continue listening" keeps the session (and its clock); a fresh start begins a new one.
    const continuing = state.source === "mic" && state.lines.length > 0;
    if (!continuing) mic.abort();
    meter.stop();
    stopSpeaking();
    setBlocked(false);
    setProcessing(false);
    meterRetried.current = false;
    langRef.current = lang;
    dispatch({ type: "START_MIC" });
    if (!mic.start(lang)) {
      dispatch({ type: "ERROR", message: UNSUPPORTED_MESSAGE });
      return;
    }
    // The sound meter only drives the orb. If it fails, speech-to-text keeps working.
    const r = await meter.start();
    if (!r.ok && (r.reason === "denied" || r.reason === "no-device")) {
      mic.abort();
      setBlocked(true);
      dispatch({ type: "ERROR", message: describeMeterFailure(r.reason) });
    }
  }

  function stop() {
    if (state.source === "mic") mic.stop();
    meter.stop();
    if (hasWords) setProcessing(true);
    dispatch({ type: "STOP" });
  }

  function startDemo(id: string) {
    mic.abort();
    meter.stop();
    stopSpeaking();
    setProcessing(false);
    demoStartedAt.current = nowMs();
    dispatch({ type: "START_DEMO", id });
  }

  function reset() {
    mic.abort();
    meter.stop();
    stopSpeaking();
    setProcessing(false);
    setBlocked(false);
    dispatch({ type: "RESET" });
  }

  const unavailable = orb.activity === "unavailable";
  const canListen = mic.supported !== false;
  const showTranscript = state.running || hasWords;

  return (
    <div>
      <section aria-label="Call listening" className="flex flex-col items-center text-center">
        <div aria-live="polite" data-testid="call-status" className="min-h-[7.5rem] px-2">
          <h1 data-testid="orb-title" className="display text-balance text-[44px] sm:text-[60px]">
            {orb.title}
          </h1>
          <p data-testid="orb-detail" className="mx-auto mt-2 max-w-md text-balance text-[20px] leading-snug text-olive-soft">
            {orb.detail}
          </p>
        </div>

        <FluidOrb
          activity={orb.activity}
          tone={orb.tone}
          getLevel={meter.getLevel}
          pulse={state.lines.length}
          className="mt-2 w-[min(80vw,380px)]"
        />

        <div className="flex min-h-10 flex-wrap items-center justify-center gap-2">
          {listening && <MicIndicator soundShown={meter.active} voice={meter.voice} lang={lang} />}
          {state.source === "demo" && demo && (
            <span className="inline-flex flex-wrap items-center justify-center gap-2 text-[17px] text-olive-soft">
              <span className="badge badge-sim">Simulated</span>
              {demo.title}
              {demoPlaying ? "" : " (finished)"}
            </span>
          )}
        </div>

        <div className="mt-4 w-full max-w-md space-y-3">
          {unavailable && !state.running ? (
            <UnavailableActions blocked={blocked} onRetry={startListening} onPasteInstead={onPasteInstead} />
          ) : state.running ? (
            <button type="button" onClick={stop} data-testid="stop-listening" className="btn btn-primary btn-lg">
              <Square size={18} />
              {demoPlaying ? "Stop simulated call" : "Stop Listening"}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void startListening()}
                disabled={mic.supported === null}
                data-testid="start-listening"
                className="btn btn-primary btn-lg"
              >
                <Mic size={26} />
                {state.source === "mic" && state.lines.length > 0 ? "Continue listening" : "Start listening"}
              </button>
              <p className="text-[17px] leading-snug text-olive-soft">Put the call on speaker and keep this phone close to it.</p>
            </>
          )}
          {!unavailable && (
            <button type="button" onClick={onPasteInstead} data-testid="tab-message" className="btn btn-ghost min-h-14 text-[18px]">
              <MessageSquare size={19} />
              Paste a message instead
            </button>
          )}
        </div>
      </section>

      {state.error && !unavailable && (
        <p role="alert" data-testid="call-error" className="notice-warm mt-6 flex gap-3 p-5 text-[20px] leading-relaxed">
          <AlertTriangle size={22} className="mt-1 shrink-0 text-peach-700" />
          <span>{state.error}</span>
        </p>
      )}

      {alert && (
        <div className="mt-6">
          <SafetyAlert alert={alert} />
        </div>
      )}

      {(showTranscript || canListen) && (
        <div className="mt-6">
          <LiveTranscript
            title={state.source === "demo" ? "Live transcript · Simulated" : "Live transcript"}
            segments={segments}
            committedIndicators={finalIndicators}
            partialIndicators={result.indicators}
            live={state.running}
            emptyText="Your conversation will appear here once you start listening."
            headerExtra={canListen ? <LanguagePicker value={lang} onChange={setLang} disabled={state.running} /> : undefined}
            onClear={() => {
              stopSpeaking();
              dispatch({ type: "CLEAR" });
            }}
          />
        </div>
      )}

      {hasWords && (
        <div className="mt-6 space-y-6">
          <CoachCard result={result} />
          <DetectionTimeline events={timeline} />
        </div>
      )}

      {(hasWords || state.error) && !state.running && (
        <button type="button" onClick={reset} data-testid="reset" className="btn btn-secondary mt-6">
          Clear and start over
        </button>
      )}

      <section aria-labelledby="demo-title" className="surface-quiet mt-10 p-6 sm:p-7">
        <h2 id="demo-title" className="flex items-center gap-3 text-[22px] font-semibold">
          <span className="icon-tile bg-paper">
            <Play size={18} />
          </span>
          Try a simulated call
        </h2>
        <p className="mt-2 text-[18px] text-olive-soft">
          See how Pehchaan helps. Made-up callers, no microphone needed. For a spoken, presentation-ready version, open the{" "}
          <a href="/demo" data-testid="call-demo-link" className="link">
            Live Demo Lab
          </a>
          .
        </p>
        <div className="mt-4 space-y-2.5">
          {DEMO_SCRIPTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => startDemo(s.id)}
              data-testid={`demo-${s.id}`}
              className="group flex min-h-16 w-full items-center gap-3 rounded-2xl bg-paper px-4 py-3 text-left text-[19px] font-medium text-olive shadow-[var(--shadow-soft)] transition hover:bg-sage-50"
            >
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage-50 text-sage-700 transition group-hover:bg-paper">
                <Play size={16} />
              </span>
              <span className="flex-1">
                <span className="badge badge-sim mb-1">Simulated</span>
                <span className="block">{s.title}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function MicIndicator({ soundShown, voice, lang }: { soundShown: boolean; voice: boolean; lang: SpeechLanguage }) {
  const label = SPEECH_LANGUAGES.find((l) => l.id === lang)?.label ?? "English";
  return (
    <span data-testid="mic-indicator" className="mt-1 inline-flex items-center gap-2 rounded-full bg-paper px-4 py-1.5 text-[16px] font-medium text-olive shadow-[var(--shadow-soft)]">
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${voice ? "bg-sage-700" : "bg-sage-300"} motion-safe:animate-breathe`} />
      <Mic size={16} className="text-sage-700" />
      Live · Listening <span className="font-normal text-olive-soft">· {label}</span>
      {soundShown && <span className="sr-only">{voice ? ", hearing voice" : ", quiet"}</span>}
    </span>
  );
}

function UnavailableActions({
  blocked,
  onRetry,
  onPasteInstead,
}: {
  blocked: boolean;
  onRetry: () => void;
  onPasteInstead: () => void;
}) {
  return (
    <div data-testid="mic-unavailable" className="space-y-3">
      <button type="button" onClick={onPasteInstead} data-testid="tab-message" className="btn btn-primary btn-lg">
        <MessageSquare size={24} />
        Check a message instead
      </button>
      {blocked && (
        <>
          <button type="button" onClick={onRetry} data-testid="start-listening" className="btn btn-secondary">
            <Mic size={22} />
            Try the microphone again
          </button>
          <p className="text-[17px] leading-snug text-olive-soft">
            If you blocked it, allow the microphone in your browser&apos;s site settings first.
          </p>
        </>
      )}
      {!blocked && <p data-testid="mic-unsupported" className="text-[17px] leading-snug text-olive-soft">{UNSUPPORTED_MESSAGE}</p>}
    </div>
  );
}

/** Which language the browser should listen for. Applies to the next start; locked while listening. */
function LanguagePicker({ value, onChange, disabled }: { value: SpeechLanguage; onChange: (lang: SpeechLanguage) => void; disabled: boolean }) {
  return (
    <div className="w-full sm:w-auto">
      <span id="speech-language-label" className="sr-only">
        Language the caller is speaking
      </span>
      <div
        role="radiogroup"
        aria-labelledby="speech-language-label"
        aria-describedby="speech-language-note"
        data-testid="speech-language"
        data-value={value}
        className="segmented grid-cols-2 p-1"
      >
        {SPEECH_LANGUAGES.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={value === l.id}
            disabled={disabled}
            onClick={() => onChange(l.id)}
            data-testid={`lang-${l.id}`}
            className="segment min-h-12 px-4 text-[16px] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {l.id === "hi-IN" ? "Hindi" : "English"}
          </button>
        ))}
      </div>
      <p id="speech-language-note" data-testid="speech-language-note" className={value === "hi-IN" ? "mt-1.5 max-w-xs text-[14px] leading-snug text-olive-soft" : "sr-only"}>
        {value === "hi-IN"
          ? "Works best when the caller mostly speaks Hindi. Mixed Hindi and English may not be written down correctly."
          : "For a caller who mostly speaks Hindi, choose Hindi. Accuracy depends on your browser."}
      </p>
    </div>
  );
}
