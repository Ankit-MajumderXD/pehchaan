"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { callReducer, initialCallState } from "@/lib/call/session";
import { DEMO_SCRIPTS, getDemoScript } from "@/lib/call/demoScripts";
import { scoreText } from "@/lib/rules/score";
import { SPEECH_LANGUAGES, type SpeechLanguage } from "@/lib/call/recognition";
import { stopSpeaking } from "@/lib/speech";
import { useSpeechRecognition } from "./useSpeechRecognition";
import { CoachCard } from "./CoachCard";
import { HighlightedText } from "./HighlightedText";
import { Waveform, type WaveTone } from "./Waveform";
import { AlertTriangle, Info, Lock, Mic, Phone, Play, Square } from "@/components/icons";

/** Time between lines of a simulated call. */
const DEMO_LINE_MS = 2800;

const UNSUPPORTED_MESSAGE =
  "This browser cannot listen to calls. Try a simulated call below, or use “Check a message”.";

/** active is false when the "Check a message" tab is open: listening and simulated calls pause. */
export function ListenPanel({ active }: { active: boolean }) {
  const [state, dispatch] = useReducer(callReducer, initialCallState);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const [lang, setLang] = useState<SpeechLanguage>("en-IN");

  const mic = useSpeechRecognition({
    onFinal: (text) => dispatch({ type: "FINAL", text }),
    onInterim: (text) => dispatch({ type: "INTERIM", text }),
    onError: (message) => dispatch({ type: "ERROR", message }),
  });

  const finalText = state.lines.join("\n");
  const fullText = [finalText, state.interim].filter(Boolean).join("\n");
  // Scored locally, in this browser. Nothing is sent anywhere.
  const result = useMemo(() => scoreText(fullText), [fullText]);
  const finalIndicators = useMemo(() => scoreText(finalText).indicators, [finalText]);

  // Play the next line of a simulated call.
  useEffect(() => {
    if (state.source !== "demo" || !state.running) return;
    const id = window.setTimeout(() => dispatch({ type: "DEMO_NEXT" }), DEMO_LINE_MS);
    return () => window.clearTimeout(id);
  }, [state.source, state.running, state.lines.length]);

  // Leaving this tab stops the microphone and any simulated call. The words stay on screen.
  const { stop: stopMic } = mic;
  useEffect(() => {
    if (active) return;
    stopMic();
    dispatch({ type: "STOP" });
  }, [active, stopMic]);

  // Keep the newest words in view.
  useEffect(() => {
    const el = transcriptRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [fullText]);

  const listening = state.running && state.source === "mic";
  const demoPlaying = state.running && state.source === "demo";
  const demo = state.demoId ? getDemoScript(state.demoId) : undefined;

  function startListening() {
    mic.abort();
    dispatch({ type: "START_MIC" });
    if (!mic.start(lang)) dispatch({ type: "ERROR", message: UNSUPPORTED_MESSAGE });
  }

  function stop() {
    if (state.source === "mic") mic.stop();
    dispatch({ type: "STOP" });
  }

  function startDemo(id: string) {
    mic.abort();
    stopSpeaking();
    dispatch({ type: "START_DEMO", id });
  }

  function reset() {
    mic.abort();
    stopSpeaking();
    dispatch({ type: "RESET" });
  }

  const hasWords = fullText.trim().length > 0;
  const danger = hasWords && (result.riskLevel === "HIGH" || result.riskLevel === "CRITICAL");
  const waveTone: WaveTone = danger ? "danger" : listening ? "live" : demoPlaying ? "sim" : "idle";

  return (
    <div className="space-y-6">
      <section aria-label="Listening controls" className="surface overflow-hidden p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">
            <Phone size={16} />
            Call console
          </p>
          <StatusPill listening={listening} demoPlaying={demoPlaying} />
        </div>
        <div className="mt-4">
          <Waveform tone={waveTone} active={state.running} />
        </div>

        {mic.supported === false && (
          <p data-testid="mic-unsupported" className="notice-amber mt-5 flex gap-3 p-5 text-[22px] leading-relaxed">
            <Info size={24} className="mt-1 shrink-0 text-amber-300" />
            <span>{UNSUPPORTED_MESSAGE}</span>
          </p>
        )}

        {mic.supported !== false && (
          <LanguagePicker value={lang} onChange={setLang} disabled={state.running} />
        )}

        {(state.running || mic.supported !== false) && (
          <div className="mt-5">
            {state.running ? (
              <button
                type="button"
                onClick={stop}
                data-testid="stop-listening"
                className="btn btn-lg border border-line-strong bg-ink-3 text-[26px] text-white hover:border-lime-400/60"
              >
                <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full bg-lime-400 text-neutral-950 shadow-[0_0_0_6px_rgb(198_255_0/0.15)]">
                  <Square size={16} className="text-neutral-950" />
                </span>
                {demoPlaying ? "Stop simulated call" : "Stop listening"}
              </button>
            ) : (
              <button
                type="button"
                onClick={startListening}
                disabled={mic.supported === null}
                data-testid="start-listening"
                className="btn btn-primary btn-lg text-[26px]"
              >
                <Mic size={28} />
                {state.source === "mic" && state.lines.length > 0 ? "Continue listening" : "Start listening"}
              </button>
            )}
            {mic.supported !== false && (
              <p className="mt-3 text-center text-lg text-neutral-400">Put the call on speaker and keep this phone close to it.</p>
            )}
          </div>
        )}

        <p aria-live="polite" data-testid="call-status" className="mt-4 min-h-8 text-center text-[20px] font-semibold">
          {listening && (
            <span className="inline-flex items-center gap-3 text-lime-300">
              <LiveBars />
              Listening…
            </span>
          )}
          {state.source === "demo" && demo && (
            <span className="inline-flex flex-wrap items-center justify-center gap-2 text-lime-200">
              <span className="badge badge-sim">Simulated</span>
              {demo.title}
              {demoPlaying ? "…" : " (finished)"}
            </span>
          )}
        </p>
      </section>

      {state.error && (
        <p role="alert" data-testid="call-error" className="notice-amber flex gap-3 p-5 text-[22px] leading-relaxed">
          <AlertTriangle size={24} className="mt-1 shrink-0 text-amber-300" />
          <span>{state.error}</span>
        </p>
      )}

      <CoachCard
        result={result}
        waiting={!hasWords}
        waitingText="Warnings will appear here as soon as Pehchaan hears scam signs."
      />

      {hasWords && (
        <section aria-labelledby="transcript-title" className="surface overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 id="transcript-title" className="text-xl font-bold">
              {state.source === "demo" ? "What the caller said (simulated)" : "What Pehchaan heard"}
            </h2>
            {state.running && <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-500 motion-safe:animate-pulse" />}
          </div>
          <div
            ref={transcriptRef}
            data-testid="transcript"
            className="max-h-80 overflow-y-auto whitespace-pre-wrap bg-ink-0/60 px-5 py-4 text-[22px] leading-[1.7] text-neutral-100"
          >
            <HighlightedText text={finalText} indicators={finalIndicators} />
            {state.interim && (
              <span className="text-neutral-400">
                {finalText ? "\n" : ""}
                <HighlightedText text={state.interim} indicators={result.indicators} />
              </span>
            )}
          </div>
          <p className="flex items-center gap-2 border-t border-line px-5 py-3 text-base text-neutral-400">
            <Lock size={16} className="shrink-0" />
            Speech-to-text can mishear words. Not saved anywhere.
          </p>
        </section>
      )}

      {(hasWords || state.error) && (
        <button type="button" onClick={reset} data-testid="reset" className="btn btn-secondary font-semibold">
          Clear and start over
        </button>
      )}

      <section aria-labelledby="demo-title" className="surface p-6 sm:p-7">
        <h2 id="demo-title" className="flex items-center gap-3 text-2xl font-bold">
          <span className="icon-tile">
            <Play size={20} />
          </span>
          Try a simulated call
        </h2>
        <p className="mt-3 text-lg text-neutral-300">
          See how Pehchaan warns you. Made-up callers, no microphone needed.
        </p>
        <div className="mt-5 space-y-3">
          {DEMO_SCRIPTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => startDemo(s.id)}
              data-testid={`demo-${s.id}`}
              className="group flex min-h-16 w-full items-center gap-3 rounded-2xl border border-line-strong bg-white/[0.02] px-4 py-3 text-left text-[19px] font-semibold text-neutral-100 transition hover:border-lime-400/60 hover:bg-lime-500/10"
            >
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lime-500/15 text-lime-200 ring-1 ring-lime-400/40 transition group-hover:bg-lime-500/25">
                <Play size={18} />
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

function StatusPill({ listening, demoPlaying }: { listening: boolean; demoPlaying: boolean }) {
  if (listening)
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-lime-400/40 bg-lime-400/10 px-3 py-1 text-sm font-bold text-lime-200">
        <span className="h-2 w-2 rounded-full bg-lime-400 motion-safe:animate-pulse" />
        Live
      </span>
    );
  if (demoPlaying)
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-lime-400/40 bg-lime-500/10 px-3 py-1 text-sm font-bold text-lime-200">
        <span className="h-2 w-2 rounded-full bg-lime-300 motion-safe:animate-pulse" />
        Playing
      </span>
    );
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3 py-1 text-sm font-bold text-neutral-400">
      <span className="h-2 w-2 rounded-full bg-neutral-500" />
      Idle
    </span>
  );
}

function LiveBars() {
  return (
    <span aria-hidden="true" className="flex h-5 items-end gap-[3px]">
      {[0, 150, 300, 450].map((d) => (
        <span key={d} className="w-[4px] rounded-full bg-lime-400 h-full motion-safe:animate-live-bar" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}

/** Which language the browser should listen for. Locked while listening; applies to the next start. */
function LanguagePicker({
  value,
  onChange,
  disabled,
}: {
  value: SpeechLanguage;
  onChange: (lang: SpeechLanguage) => void;
  disabled: boolean;
}) {
  return (
    <div className="mt-5">
      <p id="speech-language-label" className="text-lg font-semibold text-neutral-200">
        Language the caller is speaking
      </p>
      <div
        role="radiogroup"
        aria-labelledby="speech-language-label"
        data-testid="speech-language"
        data-value={value}
        className="segmented mt-2 grid-cols-2"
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
            className="segment text-[19px] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {l.label}
          </button>
        ))}
      </div>
      <p data-testid="speech-language-note" className="mt-2 text-base leading-relaxed text-neutral-400">
        {value === "hi-IN"
          ? "Hindi works best when the caller mostly speaks Hindi. Mixed Hindi and English may not be written down correctly. Support depends on your browser."
          : "Best for English. For a caller who mostly speaks Hindi, choose Hindi. Accuracy depends on your browser."}
      </p>
    </div>
  );
}
