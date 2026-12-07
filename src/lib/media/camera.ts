// Camera access for the live text check. Video only (no microphone), asked for only after a tap,
// never recorded or uploaded. Browser APIs are injected so the lifecycle can be tested with fakes.

import { failureFromError, type MeterFailure, type StreamLike } from "../audio/micMeter.ts";

export type Facing = "environment" | "user";
export type CameraStart = { ok: true; stream: StreamLike } | { ok: false; reason: MeterFailure };

export type CameraEnv = {
  getUserMedia?: (constraints: { audio: false; video: Record<string, unknown> }) => Promise<StreamLike>;
};

export type Camera = {
  start(facing: Facing): Promise<CameraStart>;
  /** Stop every camera track. Safe to call any time. */
  stop(): void;
  readonly active: boolean;
};

export function createCamera(env: CameraEnv): Camera {
  let stream: StreamLike | null = null;
  let generation = 0;

  function release() {
    stream?.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // Ignore.
      }
    });
    stream = null;
  }

  return {
    async start(facing) {
      release();
      const mine = ++generation;
      if (!env.getUserMedia) return { ok: false, reason: "unsupported" };
      let got: StreamLike;
      try {
        got = await env.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
      } catch (e) {
        return { ok: false, reason: failureFromError(e) };
      }
      if (mine !== generation) {
        got.getTracks().forEach((t) => t.stop());
        return { ok: false, reason: "error" };
      }
      stream = got;
      return { ok: true, stream: got };
    },
    stop() {
      generation++;
      release();
    },
    get active() {
      return stream !== null;
    },
  };
}

export function browserCameraEnv(win: unknown): CameraEnv {
  if (typeof win !== "object" || win === null) return {};
  const devices = (win as { navigator?: { mediaDevices?: { getUserMedia?: (c: unknown) => Promise<StreamLike> } } }).navigator?.mediaDevices;
  if (!devices || typeof devices.getUserMedia !== "function") return {};
  return { getUserMedia: (c) => devices.getUserMedia!.call(devices, c) };
}

export function describeCameraFailure(reason: MeterFailure): string {
  switch (reason) {
    case "denied":
      return "Camera permission was blocked. Allow the camera in your browser's site settings, or upload a photo or video instead.";
    case "no-device":
      return "No camera was found on this device. You can upload a photo or video instead.";
    case "busy":
      return "Another app is using the camera. Close it and try again.";
    case "unsupported":
      return "This browser cannot open the camera here. Make sure the page is opened over https, or upload a file instead.";
    default:
      return "The camera could not be started. Please try again.";
  }
}
