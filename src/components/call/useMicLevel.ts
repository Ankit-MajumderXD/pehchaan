"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { browserMicEnv, createMicMeter, type MeterStart, type MicMeter } from "@/lib/audio/micMeter";
import { nextVoiceState, rmsToLevel, smoothLevel, type VoiceState } from "@/lib/orb/orbModel";

// The microphone's loudness for the voice orb. Audio stays in this browser's Web Audio graph:
// it is never recorded, saved or uploaded. Speech-to-text is separate (see useSpeechRecognition).

const VOICE_POLL_MS = 120;
const QUIET: VoiceState = { voice: false, lastLoudAt: 0 };

export function useMicLevel() {
  const meterRef = useRef<MicMeter | null>(null);
  const voiceRef = useRef<VoiceState>(QUIET);
  const [active, setActive] = useState(false);
  const [voice, setVoice] = useState(false);

  /** Current level, 0–1, from real microphone input only. */
  const getLevel = useCallback(() => {
    const m = meterRef.current;
    return m && m.active ? rmsToLevel(m.read()) : 0;
  }, []);

  /** Call only from a button press: this is when the browser asks for the microphone. */
  const start = useCallback(async (): Promise<MeterStart> => {
    meterRef.current ??= createMicMeter(browserMicEnv(window));
    const result = await meterRef.current.start();
    setActive(result.ok);
    return result;
  }, []);

  /** Stops every microphone track and closes the audio context. */
  const stop = useCallback(() => {
    meterRef.current?.stop();
    voiceRef.current = QUIET;
    setActive(false);
    setVoice(false);
  }, []);

  // Voice / silence, checked a few times a second (the orb itself reads the level every frame).
  useEffect(() => {
    if (!active) return;
    let level = 0;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      level = smoothLevel(level, getLevel(), now - last);
      last = now;
      const next = nextVoiceState(voiceRef.current, level, now);
      if (next.voice !== voiceRef.current.voice) setVoice(next.voice);
      voiceRef.current = next;
    }, VOICE_POLL_MS);
    return () => window.clearInterval(id);
  }, [active, getLevel]);

  // Release the microphone if the person leaves the page.
  useEffect(() => () => meterRef.current?.stop(), []);

  return { active, voice, getLevel, start, stop };
}
