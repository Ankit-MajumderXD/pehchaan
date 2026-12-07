// Checks an uploaded audio or video file before anything reads it: size, extension, declared type and
// the file's own signature bytes. The extension alone is never trusted. Whether the browser can actually
// decode it is checked separately, when it is opened.

export type MediaKind = "audio" | "video";
export type MediaFormat = "MP3" | "WAV" | "MP4" | "M4A" | "MOV" | "WEBM" | "OGG";

export const MEDIA_MAX_BYTES = 100 * 1024 * 1024;

const EXT: Record<string, { format: MediaFormat; kind: MediaKind }> = {
  mp3: { format: "MP3", kind: "audio" },
  wav: { format: "WAV", kind: "audio" },
  m4a: { format: "M4A", kind: "audio" },
  aac: { format: "M4A", kind: "audio" },
  oga: { format: "OGG", kind: "audio" },
  ogg: { format: "OGG", kind: "audio" },
  opus: { format: "OGG", kind: "audio" },
  weba: { format: "WEBM", kind: "audio" },
  mp4: { format: "MP4", kind: "video" },
  m4v: { format: "MP4", kind: "video" },
  mov: { format: "MOV", kind: "video" },
  webm: { format: "WEBM", kind: "video" },
};

export const MEDIA_ACCEPT = ".mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.weba,.mp4,.m4v,.mov,.webm,audio/*,video/*";

export const MEDIA_UNSUPPORTED =
  "This file type is not supported. Use an MP3, WAV, M4A or WebM recording, or an MP4 or WebM video.";

export type MediaValidation = { ok: true; kind: MediaKind; format: MediaFormat } | { ok: false; error: string };

/** Identify a container from its first bytes. Returns null if it is not a supported audio/video file. */
export function sniffMediaFormat(b: Uint8Array): { format: MediaFormat; kind: MediaKind | "either" } | null {
  const at = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  const ascii = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b.length < 12) return null;
  if (ascii(0, "RIFF") && ascii(8, "WAVE")) return { format: "WAV", kind: "audio" };
  if (ascii(0, "ID3")) return { format: "MP3", kind: "audio" };
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0) return { format: "MP3", kind: "audio" }; // MPEG audio frame
  if (ascii(0, "OggS")) return { format: "OGG", kind: "audio" };
  if (at(0, 0x1a, 0x45, 0xdf, 0xa3)) return { format: "WEBM", kind: "either" }; // EBML (WebM / Matroska)
  if (ascii(4, "ftyp")) {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (/^(?:M4A |M4B |F4A )/.test(brand)) return { format: "M4A", kind: "audio" };
    if (/^qt {2}/.test(brand)) return { format: "MOV", kind: "video" };
    return { format: "MP4", kind: "either" }; // isom, mp41, mp42, avc1, dash, 3gp4...
  }
  return null;
}

/** Name, declared type and size, before reading the file. */
export function validateMediaFile(file: { name: string; type: string; size: number }): MediaValidation {
  if (file.size <= 0) return { ok: false, error: "This file is empty. Please choose another." };
  if (file.size > MEDIA_MAX_BYTES) return { ok: false, error: "This file is larger than 100 MB. Please choose a shorter recording or trim it first." };
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const known = EXT[ext];
  if (!known) return { ok: false, error: MEDIA_UNSUPPORTED };
  const type = file.type.toLowerCase();
  if (type && !type.startsWith("audio/") && !type.startsWith("video/") && type !== "application/octet-stream") {
    return { ok: false, error: MEDIA_UNSUPPORTED };
  }
  return { ok: true, kind: known.kind, format: known.format };
}

/** Name checks plus the signature. Disagreement between the name and the bytes is rejected. */
export function validateMediaBytes(file: { name: string; type: string; size: number }, head: Uint8Array): MediaValidation {
  const named = validateMediaFile(file);
  if (!named.ok) return named;
  const sniffed = sniffMediaFormat(head);
  if (!sniffed) return { ok: false, error: "This file's contents don't match a supported audio or video format. It may be damaged or renamed." };
  const family = (f: MediaFormat) => (f === "MP4" || f === "M4A" || f === "MOV" ? "iso" : f);
  if (family(sniffed.format) !== family(named.format)) {
    return { ok: false, error: "The file's name and its contents don't match. It may have been renamed. Please choose the original file." };
  }
  const declared = file.type.toLowerCase();
  const kind: MediaKind =
    sniffed.kind === "either" ? (declared.startsWith("audio/") ? "audio" : declared.startsWith("video/") ? "video" : named.kind) : sniffed.kind;
  return { ok: true, kind, format: sniffed.format };
}
