// Grab a still from a <video> (file or camera) for text reading. Frames are drawn to an off-screen
// canvas, read, and dropped: nothing is stored or uploaded. Browser-only.

import { HASH_SIZE, averageHash, fitWithin, greyscaleGrid } from "@/lib/media/frames";

export type Frame = { canvas: HTMLCanvasElement; hash: string };

/** Draw the current video picture, scaled down for OCR, plus a small hash to spot repeats. */
export function captureFrame(video: HTMLVideoElement): Frame | null {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return null;
  const size = fitWithin(w, h, 1280);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, size.width, size.height);

  const tiny = document.createElement("canvas");
  tiny.width = 64;
  tiny.height = 64;
  const tctx = tiny.getContext("2d", { willReadFrequently: true });
  if (!tctx) return null;
  tctx.drawImage(canvas, 0, 0, 64, 64);
  const px = tctx.getImageData(0, 0, 64, 64).data;
  return { canvas, hash: averageHash(greyscaleGrid(px, 64, 64, HASH_SIZE)) };
}

/** Seek a video to a time and wait until the picture is ready (or give up after a few seconds). */
export function seekTo(video: HTMLVideoElement, seconds: number, timeoutMs = 4000): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      video.removeEventListener("seeked", onSeeked);
      window.clearTimeout(timer);
      resolve(ok);
    };
    const onSeeked = () => finish(true);
    const timer = window.setTimeout(() => finish(false), timeoutMs);
    video.addEventListener("seeked", onSeeked);
    video.currentTime = Math.min(Math.max(0, seconds), Math.max(0, (video.duration || 0) - 0.05));
  });
}
