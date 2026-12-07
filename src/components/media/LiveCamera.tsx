"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { browserCameraEnv, createCamera, describeCameraFailure, type Camera, type Facing } from "@/lib/media/camera";
import { CAMERA_MAX_AUTO_FRAMES, CAMERA_MIN_INTERVAL_MS, createFrameDeduper } from "@/lib/media/frames";
import { isPoorOcr } from "@/lib/ocr/text";
import { formatClock, type EvidenceSource } from "@/lib/intelligence/timeline";
import { formatMegabytes } from "@/lib/transcription/modelCache";
import { OCR_DOWNLOAD_BYTES, ocrIsLoaded, readTextFromImage } from "@/components/engines/ocrEngine";
import { captureFrame } from "./frameCapture";
import { MediaResults } from "./MediaResults";
import { AlertTriangle, Camera as CameraIcon, Square, SwitchCamera, X } from "@/components/icons";

const nowMs = () => Date.now();

/**
 * Point the camera at a screen or paper (a payment request, a "bank" notice, a QR poster) and read the
 * words on this device. Video only: no sound. Frames are read and dropped, never saved or uploaded.
 */
export function LiveCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraRef = useRef<Camera | null>(null);
  const startedAt = useRef(0);
  const busyRef = useRef(false);
  const dedupe = useRef(createFrameDeduper());
  const autoCount = useRef(0);

  const [on, setOn] = useState(false);
  const [facing, setFacing] = useState<Facing>("environment");
  const [error, setError] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [found, setFound] = useState<EvidenceSource[]>([]);

  const stopCamera = useCallback(() => {
    cameraRef.current?.stop();
    if (videoRef.current) videoRef.current.srcObject = null;
    setOn(false);
    setAuto(false);
  }, []);

  // Leaving the page or hiding the tab stops the camera.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) stopCamera();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      cameraRef.current?.stop();
    };
  }, [stopCamera]);

  async function start(nextFacing: Facing = facing) {
    setError(null);
    cameraRef.current ??= createCamera(browserCameraEnv(window));
    const r = await cameraRef.current.start(nextFacing);
    if (!r.ok) {
      setOn(false);
      return setError(describeCameraFailure(r.reason));
    }
    const video = videoRef.current;
    if (video) {
      video.srcObject = r.stream as MediaStream;
      await video.play().catch(() => {});
    }
    if (startedAt.current === 0) startedAt.current = nowMs();
    setFacing(nextFacing);
    setOn(true);
  }

  const inspect = useCallback(async (reason: "manual" | "auto") => {
    const video = videoRef.current;
    if (!video || busyRef.current) return;
    const frame = captureFrame(video);
    if (!frame) return;
    if (!dedupe.current.isNew(frame.hash)) {
      if (reason === "manual") setStatus("Same picture as before, so it was not read again.");
      return;
    }
    busyRef.current = true;
    setStatus(ocrIsLoaded() ? "Reading the words…" : "Getting the text reader ready…");
    try {
      const r = await readTextFromImage(frame.canvas);
      frame.canvas.width = 0; // release the pixels straight away
      const at = nowMs() - startedAt.current;
      if (r.text && !isPoorOcr(r.text, r.confidence)) {
        setFound((prev) => [...prev, { id: `cam-${at}`, text: r.text, receivedAtMs: at, origin: "screen" as const }].slice(-30));
        setStatus(`Words read at ${formatClock(at)}.`);
      } else {
        setStatus(reason === "manual" ? "No clear words found. Hold the phone steady, closer to the text, in good light." : null);
      }
    } catch {
      setStatus("The words could not be read on this device.");
    } finally {
      busyRef.current = false;
    }
  }, []);

  // Automatic checking: one frame every few seconds, only while the camera is on, and never forever.
  useEffect(() => {
    if (!auto || !on) return;
    autoCount.current = 0;
    const timer = window.setInterval(() => {
      autoCount.current++;
      if (autoCount.current > CAMERA_MAX_AUTO_FRAMES) {
        setAuto(false);
        setStatus("Automatic checking paused after a while. Tap to turn it on again.");
        return;
      }
      void inspect("auto");
    }, CAMERA_MIN_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [auto, on, inspect]);

  function clearResults() {
    setFound([]);
    setStatus(null);
    dedupe.current.reset();
    startedAt.current = on ? nowMs() : 0;
  }

  return (
    <div className="space-y-6">
      <section className="surface space-y-4 p-5 sm:p-7">
        <div className="relative overflow-hidden rounded-[22px] bg-olive">
          <video ref={videoRef} data-testid="camera-preview" playsInline muted className={`aspect-[3/4] w-full object-cover sm:aspect-video ${on ? "" : "invisible"}`} />
          {!on && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <p className="text-[18px] text-cream">The camera is off.</p>
            </div>
          )}
          {on && (
            <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-paper/90 px-3 py-1 text-[14px] font-medium text-olive">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-terracotta motion-safe:animate-breathe" />
              Camera on · not recording
            </span>
          )}
        </div>

        {error && (
          <p role="alert" data-testid="camera-error" className="notice-warm flex items-start gap-3 p-4 text-[17px]">
            <AlertTriangle size={20} className="mt-0.5 shrink-0 text-peach-700" />
            {error}
          </p>
        )}

        {!on ? (
          <button type="button" onClick={() => void start()} data-testid="camera-start" className="btn btn-primary btn-lg">
            <CameraIcon size={24} />
            Start camera
          </button>
        ) : (
          <div className="space-y-3">
            <button type="button" onClick={() => void inspect("manual")} data-testid="camera-capture" className="btn btn-primary btn-lg">
              <CameraIcon size={24} />
              Check what the camera sees
            </button>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setAuto((a) => !a)}
                aria-pressed={auto}
                data-testid="camera-auto"
                className={`btn min-h-14 text-[17px] ${auto ? "btn-soft" : "btn-secondary"}`}
              >
                {auto ? "Automatic checking: on" : "Check automatically"}
              </button>
              <button type="button" onClick={() => void start(facing === "environment" ? "user" : "environment")} className="btn btn-secondary min-h-14 text-[17px]">
                <SwitchCamera size={20} />
                {facing === "environment" ? "Use front camera" : "Use back camera"}
              </button>
            </div>
            <button type="button" onClick={stopCamera} data-testid="camera-stop" className="btn btn-secondary">
              <Square size={16} />
              Stop camera
            </button>
          </div>
        )}
        {status && (
          <p role="status" data-testid="camera-status" className="text-[16px] text-olive-soft">
            {status}
          </p>
        )}
        <p className="text-[15px] leading-relaxed text-olive-soft">
          {auto ? `Reads one still about every ${CAMERA_MIN_INTERVAL_MS / 1000} seconds, skipping repeats. ` : ""}
          Only words are read. The camera picture is not recorded, saved or uploaded, and no sound is captured.
          {!ocrIsLoaded() && ` The first check downloads the text reader (about ${formatMegabytes(OCR_DOWNLOAD_BYTES)}).`}
        </p>
      </section>

      {found.length > 0 && <MediaResults sources={found} heardSpeech={false} live />}

      {found.length > 0 && (
        <button type="button" onClick={clearResults} data-testid="camera-clear" className="btn btn-secondary">
          <X size={20} />
          Clear results
        </button>
      )}
    </div>
  );
}
