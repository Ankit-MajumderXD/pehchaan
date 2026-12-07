"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DEMO_SCENARIOS, SIMULATED_LABEL, getScenario, type VoiceStyle } from "@/lib/demo/scenarios";
import { createDemoPlayer, msPerWordFor, splitWords, type DemoPlayer, type DemoStatus } from "@/lib/demo/player";
import { analyseDemo, reachedCritical } from "@/lib/demo/analysis";
import { SPEEDS, STYLE_SETTINGS, isHindiVoice, rankVoices, speechSettings, type VoiceInfo } from "@/lib/demo/voices";
import { EMPTY_TRANSCRIPT, allSegments, applySegment, transcriptText, type TranscriptState } from "@/lib/transcription/segments";
import { scoreText } from "@/lib/rules/score";
import { toneFor, type OrbActivity } from "@/lib/orb/orbModel";
import { LEVEL_COPY } from "@/lib/call/labels";
import { FluidOrb } from "@/components/orb/FluidOrb";
import { LiveTranscript } from "@/components/intelligence/LiveTranscript";
import { SafetyAlert } from "@/components/intelligence/SafetyAlert";
import { DetectionTimeline } from "@/components/intelligence/DetectionTimeline";
import { SiteHeader } from "@/components/SiteHeader";
import { LogoMark } from "@/components/Logo";
import { createBrowserVoice, speechSupported } from "./browserVoice";
import { AlertTriangle, Check, Info, Play, ShieldCheck, Square, Volume, X } from "@/components/icons";

// The Live Demo Lab: a SIMULATED scam call, spoken by the browser's voice, with the transcript revealed
// word by word and analysed by the same engine as the Live Call Coach. No microphone is used.

const noopSubscribe = () => () => {};
const nowMs = () => Date.now();
const windowClock = {
  now: nowMs,
  setTimeout: (fn: () => void, ms: number) => window.setTimeout(fn, ms),
  clearTimeout: (id: number) => window.clearTimeout(id),
};

const STATUS_TEXT: Record<DemoStatus, string> = {
  idle: "Ready",
  playing: "Simulated caller speaking",
  paused: "Paused",
  completed: "Demo complete",
  stopped: "Demo stopped",
  "auto-stopped": "Demo playback stopped after a critical warning.",
};

const LEVEL_STYLE = {
  LOW: "bg-sage-50 text-sage-ink",
  MEDIUM: "bg-peach-50 text-peach-700",
  HIGH: "bg-peach-100 text-peach-700",
  CRITICAL: "bg-terra-50 text-terra-ink",
} as const;

export function DemoLab() {
  const supported = useSyncExternalStore(noopSubscribe, speechSupported, () => false);
  const [scenarioId, setScenarioId] = useState(DEMO_SCENARIOS[0].id);
  const scenario = getScenario(scenarioId)!;
  const [style, setStyle] = useState<VoiceStyle>(scenario.voiceStyle);
  const [speed, setSpeed] = useState(1);
  const [voiceName, setVoiceName] = useState<string | null>(null);
  const [withVoice, setWithVoice] = useState(true);
  const [autoStop, setAutoStop] = useState(true);
  const [status, setStatus] = useState<DemoStatus>("idle");
  const [transcript, setTranscript] = useState<TranscriptState>(EMPTY_TRANSCRIPT);
  const [voiceProblem, setVoiceProblem] = useState<string | null>(null);
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  const [present, setPresent] = useState(false);

  const playerRef = useRef<DemoPlayer | null>(null);
  const transcriptRef = useRef<TranscriptState>(EMPTY_TRANSCRIPT);
  const lastWordAt = useRef(0);
  const statusRef = useRef<DemoStatus>("idle");
  const rootRef = useRef<HTMLDivElement>(null);

  // Installed voices arrive asynchronously in some browsers.
  useEffect(() => {
    if (!speechSupported()) return;
    const synth = window.speechSynthesis;
    const load = () => setVoices(synth.getVoices().map((v) => ({ name: v.name, lang: v.lang, localService: v.localService, default: v.default })));
    load();
    synth.addEventListener("voiceschanged", load);
    return () => synth.removeEventListener("voiceschanged", load);
  }, []);

  // Presentation mode from the address (?present=1), read once on the client.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("present") === "1") queueMicrotask(() => setPresent(true));
  }, []);

  // Leaving the page stops the demo and any speech.
  useEffect(
    () => () => {
      playerRef.current?.stop();
      if (speechSupported()) window.speechSynthesis.cancel();
    },
    [],
  );

  const ranked = useMemo(() => rankVoices(voices, scenario.language, Boolean(scenario.spoken)), [voices, scenario.language, scenario.spoken]);
  const chosenVoice = ranked.voices.find((v) => v.name === voiceName) ?? ranked.voices[0] ?? null;
  /** A Hindi voice reads the scenario's Devanagari version, so Hindi words are pronounced naturally. */
  const speakDevanagari = Boolean(scenario.spoken) && isHindiVoice(chosenVoice);

  const analysis = useMemo(() => analyseDemo(transcript), [transcript]);
  const hasWords = analysis.text.trim().length > 0;
  const totalWords = useMemo(() => scenario.script.reduce((n, s) => n + splitWords(s).length, 0), [scenario]);
  const shownWords = useMemo(() => allSegments(transcript).reduce((n, s) => n + splitWords(s.text).length, 0), [transcript]);

  const resetTranscript = () => {
    transcriptRef.current = EMPTY_TRANSCRIPT;
    setTranscript(EMPTY_TRANSCRIPT);
  };

  const start = useCallback(() => {
    playerRef.current?.stop();
    if (speechSupported()) window.speechSynthesis.cancel();
    transcriptRef.current = EMPTY_TRANSCRIPT;
    setTranscript(EMPTY_TRANSCRIPT);
    setVoiceProblem(null);
    const settings = speechSettings(style, speed);
    const voice =
      withVoice && supported
        ? createBrowserVoice({
            voiceName: chosenVoice?.name ?? null,
            lang: chosenVoice?.lang ?? (scenario.language === "en-IN" ? "en-IN" : "hi-IN"),
            ...settings,
          })
        : null;
    const player = createDemoPlayer(scenario.script, {
      voice,
      clock: windowClock,
      msPerWord: msPerWordFor(settings.rate),
      idPrefix: scenario.id,
      spoken: voice && speakDevanagari ? scenario.spoken : undefined,
      shouldStop: autoStop ? () => reachedCritical(scoreText(transcriptText(transcriptRef.current))) : undefined,
      events: {
        onSegment: (seg) => {
          transcriptRef.current = applySegment(transcriptRef.current, seg);
          setTranscript(transcriptRef.current);
        },
        onStatus: (s) => {
          statusRef.current = s;
          setStatus(s);
        },
        onWord: () => {
          lastWordAt.current = nowMs();
        },
        onVoiceProblem: (m) => setVoiceProblem(m),
      },
    });
    playerRef.current = player;
    player.start();
  }, [autoStop, chosenVoice, scenario, speakDevanagari, speed, style, supported, withVoice]);

  function chooseScenario(id: string) {
    playerRef.current?.stop();
    if (speechSupported()) window.speechSynthesis.cancel();
    playerRef.current = null;
    setScenarioId(id);
    setStyle(getScenario(id)!.voiceStyle);
    setVoiceName(null);
    setStatus("idle");
    statusRef.current = "idle";
    setVoiceProblem(null);
    resetTranscript();
  }

  function reset() {
    playerRef.current?.stop();
    if (speechSupported()) window.speechSynthesis.cancel();
    playerRef.current = null;
    setStatus("idle");
    statusRef.current = "idle";
    setVoiceProblem(null);
    resetTranscript();
  }

  async function togglePresent() {
    const next = !present;
    setPresent(next);
    try {
      if (next && rootRef.current?.requestFullscreen && !document.fullscreenElement) await rootRef.current.requestFullscreen();
      if (!next && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      // Full screen is optional (the browser may refuse it).
    }
  }

  // The orb follows the speech playback timeline (word events): a simulated caller, not the microphone.
  const getLevel = useCallback(() => {
    if (statusRef.current !== "playing") return 0;
    return 0.22 + 0.55 * Math.exp(-(nowMs() - lastWordAt.current) / 220);
  }, []);
  const activity: OrbActivity = status === "playing" ? "speaking" : status === "paused" ? "silence" : "idle";
  const tone = hasWords ? toneFor(analysis.result.riskLevel) : "calm";
  const playing = status === "playing";
  const finished = status === "completed" || status === "auto-stopped" || status === "stopped";
  const level = analysis.result.riskLevel;

  return (
    <div ref={rootRef} data-testid="demo-lab" data-status={status} data-present={present || undefined} className={present ? "min-h-screen overflow-y-auto bg-cream" : ""}>
      {!present && <SiteHeader current="/demo" />}

      <div className={`mx-auto w-full px-5 pb-16 sm:px-8 ${present ? "max-w-7xl pt-6" : "max-w-6xl"}`}>
        {present ? (
          <div className="flex items-center justify-between gap-4">
            <p className="flex items-center gap-3 font-serif text-[30px] text-olive">
              <LogoMark className="h-10 w-10" />
              Pehchaan Live Demo Lab
            </p>
            <button type="button" onClick={() => void togglePresent()} data-testid="present-toggle" className="btn btn-secondary w-auto px-6 text-[18px]">
              <X size={18} />
              Exit presentation
            </button>
          </div>
        ) : (
          <header className="animate-rise pt-2 text-center">
            <p className="eyebrow justify-center">Pehchaan Live Demo Lab</p>
            <h1 className="display mx-auto mt-4 max-w-3xl text-balance text-[42px] sm:text-[58px]">See how a scam unfolds. Watch Pehchaan respond.</h1>
            <p className="mx-auto mt-3 max-w-xl text-balance text-[20px] leading-relaxed text-olive-soft">
              Experience simulated conversations, live transcription and real-time safety alerts.
            </p>
          </header>
        )}

        {/* Scenario and voice settings (compact while presenting) */}
        <section aria-labelledby="scenario-title" className={`mt-8 ${present ? "" : "surface p-5 sm:p-7"}`}>
          <h2 id="scenario-title" className={present ? "sr-only" : "text-[20px] font-semibold"}>
            Choose a scenario
          </h2>
          <div role="radiogroup" aria-labelledby="scenario-title" className={`mt-3 grid gap-2.5 ${present ? "grid-cols-5" : "sm:grid-cols-2 lg:grid-cols-5"}`}>
            {DEMO_SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={s.id === scenarioId}
                onClick={() => chooseScenario(s.id)}
                data-testid={`scenario-${s.id}`}
                className={`min-h-16 rounded-2xl border px-4 py-3 text-left transition-colors ${
                  s.id === scenarioId ? "border-sage-700 bg-sage-50" : "border-line bg-paper hover:bg-cream"
                }`}
              >
                <span className="block text-[17px] font-semibold text-olive">{s.name}</span>
                {!present && <span className="mt-0.5 block text-[14px] leading-snug text-olive-soft">{s.caller}</span>}
                <span className="mt-1 block text-[13px] font-medium uppercase tracking-[0.08em] text-sage-ink">
                  {s.language === "hinglish" ? "Hinglish" : s.language === "hi-IN" ? "Hindi" : "English"}
                </span>
              </button>
            ))}
          </div>

          {!present && (
            <div className="mt-5 grid gap-4 lg:grid-cols-4">
              <div>
                <p id="style-label" className="mb-2 text-[15px] font-semibold text-olive">Voice presentation</p>
                <div role="radiogroup" aria-labelledby="style-label" className="segmented grid-cols-2 p-1">
                  {(Object.keys(STYLE_SETTINGS) as VoiceStyle[]).map((k) => (
                    <button key={k} type="button" role="radio" aria-checked={style === k} onClick={() => setStyle(k)} disabled={playing} className="segment min-h-12 px-2 text-[15px]">
                      {STYLE_SETTINGS[k].label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p id="speed-label" className="mb-2 text-[15px] font-semibold text-olive">Speed</p>
                <div role="radiogroup" aria-labelledby="speed-label" className="segmented grid-cols-3 p-1">
                  {SPEEDS.map((sp) => (
                    <button key={sp.value} type="button" role="radio" aria-checked={speed === sp.value} onClick={() => setSpeed(sp.value)} disabled={playing} className="segment min-h-12 px-2 text-[15px]">
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="demo-voice" className="mb-2 block text-[15px] font-semibold text-olive">
                  Voice
                </label>
                {supported && ranked.voices.length > 0 ? (
                  <select
                    id="demo-voice"
                    data-testid="demo-voice"
                    value={chosenVoice?.name ?? ""}
                    onChange={(e) => setVoiceName(e.target.value)}
                    disabled={playing || !withVoice}
                    className="field mt-0 min-h-12 text-[16px]"
                  >
                    {ranked.voices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-[15px] leading-snug text-olive-soft">
                    {supported ? "Loading voices…" : "This browser cannot speak. The demo will show the transcript only."}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <label className="flex min-h-12 cursor-pointer items-center gap-3 text-[15px] font-medium text-olive">
                  <input type="checkbox" checked={withVoice && supported} disabled={!supported || playing} onChange={(e) => setWithVoice(e.target.checked)} className="h-5 w-5 accent-[#657d68]" />
                  Speak the caller aloud
                </label>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 text-[15px] font-medium text-olive">
                  <input type="checkbox" checked={autoStop} disabled={playing} onChange={(e) => setAutoStop(e.target.checked)} data-testid="auto-stop" className="h-5 w-5 accent-[#657d68]" />
                  Stop at a critical warning
                </label>
              </div>
            </div>
          )}
          {!present && supported && withVoice && scenario.language !== "en-IN" && (
            <p data-testid="hindi-voice-note" className="mt-3 flex items-start gap-2 text-[15px] leading-relaxed text-olive-soft">
              <Info size={16} className="mt-1 shrink-0" />
              {speakDevanagari
                ? "A Hindi voice speaks this call from Hindi script, so the Hindi words sound natural. The transcript shows the same words the way they are usually typed (romanised), which is what Pehchaan checks."
                : ranked.fallback
                  ? "No Hindi voice is installed in this browser, so an English voice reads the romanised words and some Hindi may sound unnatural. Installing a Hindi voice (for example in your phone's text-to-speech settings) gives natural pronunciation."
                  : "This English voice reads the romanised words, so some Hindi may sound unnatural. Choose a Hindi voice for natural pronunciation."}
            </p>
          )}
          {!present && supported && withVoice && scenario.language === "en-IN" && ranked.fallback && (
            <p className="mt-3 flex items-start gap-2 text-[15px] text-olive-soft">
              <Info size={16} className="mt-0.5 shrink-0" />
              No matching voice is installed in this browser, so the closest available voice is used.
            </p>
          )}
        </section>

        <p data-testid="simulated-label" className="mt-6 rounded-full bg-champagne px-5 py-2.5 text-center text-[14px] font-bold uppercase tracking-[0.14em] text-olive">
          {SIMULATED_LABEL}
        </p>

        {/* The live stage */}
        <div className={`mt-6 grid gap-6 ${present ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" : "lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"} lg:items-start`}>
          <section aria-label="Simulated call" className="flex flex-col items-center text-center lg:sticky lg:top-6">
            <p className="text-[15px] font-semibold uppercase tracking-[0.12em] text-sage-ink">{scenario.name}</p>
            <FluidOrb activity={activity} tone={tone} getLevel={getLevel} pulse={transcript.committed.length} className={present ? "w-[min(80vw,520px)]" : "w-[min(80vw,380px)]"} />
            <p aria-live="polite" data-testid="demo-status" className={`flex items-center gap-2 font-semibold text-olive ${present ? "text-[26px]" : "text-[19px]"}`}>
              {playing && <Volume size={present ? 24 : 18} className="text-sage-700" />}
              {status === "auto-stopped" && <AlertTriangle size={present ? 24 : 18} className="text-terra-ink" />}
              {STATUS_TEXT[status]}
            </p>
            <p className="mt-1 text-[14px] text-olive-soft">{playing || status === "paused" ? "Simulated caller · no microphone is used" : scenario.caller}</p>

            <div className="mt-4 w-full max-w-md">
              <div role="progressbar" aria-label="Demo progress" aria-valuemin={0} aria-valuemax={totalWords} aria-valuenow={shownWords} className="h-2 overflow-hidden rounded-full bg-sage-50">
                <div className="h-full rounded-full bg-sage-500 transition-[width] duration-300" style={{ width: `${totalWords ? (shownWords / totalWords) * 100 : 0}%` }} />
              </div>
              <div className="mt-4 grid gap-3">
                {status === "playing" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => playerRef.current?.pause()} data-testid="demo-pause" className="btn btn-secondary">Pause</button>
                    <button type="button" onClick={() => playerRef.current?.stop()} data-testid="demo-stop" className="btn btn-primary">
                      <Square size={16} />
                      Stop demo
                    </button>
                  </div>
                ) : status === "paused" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => playerRef.current?.resume()} data-testid="demo-resume" className="btn btn-primary">
                      <Play size={18} />
                      Resume
                    </button>
                    <button type="button" onClick={() => playerRef.current?.stop()} data-testid="demo-stop" className="btn btn-secondary">Stop demo</button>
                  </div>
                ) : (
                  <button type="button" onClick={start} data-testid="demo-start" className={`btn btn-primary ${present ? "btn-lg" : ""}`}>
                    <Play size={20} />
                    {finished ? "Replay scenario" : "Start demo"}
                  </button>
                )}
                {(hasWords || finished) && status !== "playing" && (
                  <button type="button" onClick={reset} data-testid="demo-reset" className="btn btn-ghost min-h-14 text-[17px]">
                    Reset demo
                  </button>
                )}
                {!present && (
                  <button type="button" onClick={() => void togglePresent()} data-testid="present-toggle" className="btn btn-ghost min-h-14 text-[17px]">
                    Presentation mode
                  </button>
                )}
              </div>
              {voiceProblem && <p role="status" className="mt-3 text-[15px] text-olive-soft">{voiceProblem}</p>}
            </div>
          </section>

          <div className="space-y-5">
            {hasWords && (
              <div className={`flex flex-wrap items-center gap-3 ${present ? "text-[20px]" : ""}`}>
                <span data-testid="demo-level" data-level={level} className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[16px] font-semibold ${LEVEL_STYLE[level]}`}>
                  {level === "LOW" ? <ShieldCheck size={18} /> : <AlertTriangle size={18} />}
                  {LEVEL_COPY[level].level} concern
                </span>
                <span className="text-[15px] text-olive-soft">From Pehchaan&apos;s pattern engine. Not proof of fraud.</span>
              </div>
            )}
            {analysis.alert && <SafetyAlert alert={analysis.alert} />}

            {analysis.notices.length > 0 && (
              <ul data-testid="demo-notices" aria-live="polite" className="space-y-2">
                {analysis.notices.map((n) => (
                  <li key={n.stage} className="animate-fade flex items-start gap-3 rounded-2xl bg-paper px-4 py-3 shadow-[var(--shadow-soft)]">
                    <AlertTriangle size={18} className="mt-1 shrink-0 text-peach-700" />
                    <span className={present ? "text-[22px]" : "text-[17px]"}>
                      <span className="font-semibold text-olive">{n.message}</span>{" "}
                      <span className="text-olive-soft">“{n.quote}”</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className={present ? "[&_[data-testid=transcript]]:h-80 [&_[data-testid=transcript]]:text-[28px]" : ""}>
              <LiveTranscript
                title="Live transcript · Simulated"
                segments={allSegments(transcript)}
                committedIndicators={analysis.result.indicators}
                partialIndicators={analysis.result.indicators}
                live={playing}
                emptyText="Choose a scenario and press Start demo. The simulated caller's words will appear here."
                footnote="Words come from the demo script, not from speech recognition. Nothing is saved."
              />
            </div>

            {!hasWords && finished && <p className="text-[16px] text-olive-soft">Nothing was shown.</p>}
          </div>
        </div>

        {/* What to do, once there is something to say */}
        {hasWords && (
          <section aria-labelledby="guidance-title" data-testid="demo-guidance" className="surface mt-8 p-6 sm:p-8">
            <h2 id="guidance-title" className={`font-semibold ${present ? "text-[30px]" : "text-[23px]"}`}>
              What to do
            </h2>
            {analysis.guidance.length === 0 ? (
              <p className="mt-3 flex items-start gap-3 text-[19px] leading-relaxed text-olive">
                <ShieldCheck size={22} className="mt-1 shrink-0 text-sage-700" />
                No strong warning signs in this conversation. Protective advice like &quot;never share your OTP&quot; is a good sign. Still verify anything unexpected.
              </p>
            ) : (
              <ul className="mt-4 grid gap-4 md:grid-cols-2">
                {analysis.guidance.map((g) => (
                  <li key={g.id} data-guidance={g.id} className="rounded-2xl bg-cream p-5">
                    <p className={`font-semibold text-olive ${present ? "text-[22px]" : "text-[18px]"}`}>{g.action}</p>
                    <p className="mt-2 text-[15px] leading-relaxed text-olive-soft">
                      <span className="font-semibold text-olive">Detected:</span> {g.detected}
                    </p>
                    {g.why && (
                      <p className="mt-1 text-[15px] leading-relaxed text-olive-soft">
                        <span className="font-semibold text-olive">Why it matters:</span> {g.why}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 rounded-2xl bg-cream-deep p-4">
              <p className="text-[15px] font-semibold text-olive">What Pehchaan could not verify</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[14px] leading-relaxed text-olive-soft">
                {analysis.notVerified.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {finished && hasWords && (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <DetectionTimeline events={analysis.timeline} title="Detection timeline" />
            <section aria-labelledby="precautions-title" data-testid="demo-precautions" className="surface p-6 sm:p-7">
              <h2 id="precautions-title" className="text-[21px] font-semibold">
                Precautions for this scenario
              </h2>
              <ul className="mt-4 space-y-2.5">
                {scenario.precautions.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[17px] leading-relaxed text-olive">
                    <Check size={18} className="mt-1 shrink-0 text-sage-700" />
                    {p}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[14px] text-olive-soft">Try another scenario above, or replay this one.</p>
            </section>
          </div>
        )}

        {!present && (
          <p className="surface-quiet mt-10 p-6 text-[15px] leading-relaxed text-olive-soft">
            Everything on this page is simulated: the caller, the voice and the transcript come from a written script, spoken by your
            browser&apos;s built-in voice. It shows how Pehchaan&apos;s pattern engine responds; it does not test real speech recognition.
            Pehchaan cannot tell whether a voice is real or AI-generated, cannot identify speakers, and cannot hang up real phone or
            WhatsApp calls. On a real call, use the Call Coach: it listens through your microphone and can only stop its own listening.
          </p>
        )}
      </div>
    </div>
  );
}
