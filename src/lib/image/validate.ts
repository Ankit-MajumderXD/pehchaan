// Upload checks for Image Trust Check. Everything runs in the browser: files are never uploaded.

export type ImageFormat = "JPEG" | "PNG" | "WEBP";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ACCEPT_ATTRIBUTE = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

const EXTENSIONS: Record<string, ImageFormat> = { jpg: "JPEG", jpeg: "JPEG", png: "PNG", webp: "WEBP" };
const MIME_FORMATS: Record<string, ImageFormat> = { "image/jpeg": "JPEG", "image/jpg": "JPEG", "image/png": "PNG", "image/webp": "WEBP" };

export type FileInfo = { name: string; type: string; size: number };

export type ValidationResult = { ok: true; format: ImageFormat } | { ok: false; error: string };

export const UNSUPPORTED_MESSAGE = "Please choose a JPG, PNG or WebP picture.";

/** Checks name, declared type and size before the file is read. */
export function validateImageFile(file: FileInfo): ValidationResult {
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const fromExt = file.name.includes(".") ? EXTENSIONS[ext] : undefined;
  const fromMime = MIME_FORMATS[file.type.toLowerCase()];
  if (!fromExt && !fromMime) return { ok: false, error: UNSUPPORTED_MESSAGE };
  if (file.type && !fromMime) return { ok: false, error: UNSUPPORTED_MESSAGE };
  if (fromExt && fromMime && fromExt !== fromMime) return { ok: false, error: UNSUPPORTED_MESSAGE };
  if (file.size <= 0) return { ok: false, error: "This file is empty. Please choose another picture." };
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: `This picture is too large (${formatBytes(file.size)}). The limit is 10 MB.` };
  }
  return { ok: true, format: (fromMime ?? fromExt) as ImageFormat };
}

/** Reads the first bytes to confirm the file really is the picture type it claims to be. */
export function sniffImageFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "JPEG";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((b, i) => bytes[i] === b)) return "PNG";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "WEBP";
  return null;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function ascii(bytes: Uint8Array, start: number, length: number): string {
  let s = "";
  for (let i = start; i < start + length && i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}
