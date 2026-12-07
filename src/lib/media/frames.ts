// Deliberate, limited frame sampling for video and camera checks, and a tiny perceptual hash so the
// same picture is not read twice. Pure functions: tested in Node.

/** Seconds at which to look at a video, evenly spaced, never more than maxFrames. */
export function planFrameTimes(durationSec: number, intervalSec = 5, maxFrames = 24): number[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  const step = Math.max(intervalSec, durationSec / maxFrames);
  const out: number[] = [];
  // Start a little in, so the first frame is not a black fade-in.
  for (let t = Math.min(0.5, durationSec / 2); t < durationSec && out.length < maxFrames; t += step) {
    out.push(Math.round(t * 100) / 100);
  }
  return out;
}

/** Camera auto-check: one frame every 2.5 seconds at most. */
export const CAMERA_MIN_INTERVAL_MS = 2500;
/** Auto-check stops by itself after this many frames, so it never runs forever. */
export const CAMERA_MAX_AUTO_FRAMES = 120;

/** Hash grid size. 16x16 (256 bits) keeps different text screens with similar layouts apart. */
export const HASH_SIZE = 16;

/** Average hash of a size x size greyscale image (values 0–255). Returns a bit string. */
export function averageHash(grey: ArrayLike<number>, size = HASH_SIZE): string {
  const n = size * size;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += grey[i] ?? 0;
  const mean = sum / n;
  let bits = "";
  for (let i = 0; i < n; i++) bits += (grey[i] ?? 0) > mean ? "1" : "0";
  return bits;
}

export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) return Math.max(a.length, b.length);
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

/** Frames whose hashes differ in at most this share of bits are the same picture (camera held still, same screen). */
export const SAME_FRAME_SHARE = 0.02;

/** Greyscale size x size from RGBA pixels of any dimensions (box average). */
export function greyscaleGrid(rgba: ArrayLike<number>, width: number, height: number, size = HASH_SIZE): number[] {
  const out = new Array<number>(size * size).fill(0);
  const counts = new Array<number>(size * size).fill(0);
  for (let y = 0; y < height; y++) {
    const cy = Math.min(size - 1, Math.floor((y * size) / height));
    for (let x = 0; x < width; x++) {
      const cx = Math.min(size - 1, Math.floor((x * size) / width));
      const i = (y * width + x) * 4;
      out[cy * size + cx] += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      counts[cy * size + cx]++;
    }
  }
  return out.map((v, i) => (counts[i] ? v / counts[i] : 0));
}

/** Remembers recent frame hashes and says whether a new frame is worth reading. */
export function createFrameDeduper(maxRemembered = 12) {
  const recent: string[] = [];
  return {
    isNew(hash: string): boolean {
      const limit = Math.max(1, Math.floor(hash.length * SAME_FRAME_SHARE));
      if (recent.some((h) => hammingDistance(h, hash) <= limit)) return false;
      recent.push(hash);
      if (recent.length > maxRemembered) recent.shift();
      return true;
    },
    reset() {
      recent.length = 0;
    },
  };
}

/** Size to scale a frame to before reading text: long side at most maxSide, never upscaled. */
export function fitWithin(width: number, height: number, maxSide = 1280): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
