// Pehchaan code: a 6-digit, time-based code (TOTP-style) that every family device can check.
// Web Crypto only. The secret never leaves this device except inside a pairing link the user shares.
//
// code = dynamic truncation of HMAC-SHA256(key = secret, message = memberId + ":" + floor(ms / 30000))

export const SECRET_BYTES = 32;
export const WINDOW_MS = 30_000;
export const CODE_DIGITS = 6;
/** Windows accepted when verifying: previous, current, next (about ±30 s of clock difference). */
export const VERIFY_WINDOWS = [-1, 0, 1] as const;

// --- base64url (no padding) ---

export function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Returns null for anything that is not valid base64url. */
export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (typeof text !== "string" || !/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null;
  try {
    const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
    const bin = atob(b64);
    const out = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

// --- secret ---

/** 32 random bytes from the browser's secure random generator, as base64url. */
export function generateSecret(): string {
  const bytes = new Uint8Array(SECRET_BYTES);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export function isValidSecret(secret: unknown): secret is string {
  if (typeof secret !== "string") return false;
  const bytes = fromBase64Url(secret);
  return bytes !== null && bytes.length === SECRET_BYTES;
}

// --- member id ---

/**
 * A stable id from a member's name, so every device computes the same code for "Rohan".
 * Case, extra spaces and Unicode forms do not matter.
 */
export function memberIdFor(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

// --- time windows ---

export function windowFor(ms: number): number {
  return Math.floor(ms / WINDOW_MS);
}

/** Whole seconds until the code changes (1–30). */
export function secondsRemaining(ms: number): number {
  return Math.ceil((WINDOW_MS - (((ms % WINDOW_MS) + WINDOW_MS) % WINDOW_MS)) / 1000);
}

// --- code ---

const keyCache = new Map<string, Promise<CryptoKey>>();

function importKey(secret: string): Promise<CryptoKey> {
  let key = keyCache.get(secret);
  if (!key) {
    const bytes = fromBase64Url(secret);
    if (!bytes || bytes.length !== SECRET_BYTES) return Promise.reject(new Error("Invalid family key"));
    key = crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    keyCache.set(secret, key);
  }
  return key;
}

/** RFC 4226 dynamic truncation of an HMAC to a zero-padded decimal code. */
export function truncate(hmac: Uint8Array, digits = CODE_DIGITS): string {
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    (hmac[offset + 1] << 16) |
    (hmac[offset + 2] << 8) |
    hmac[offset + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

export async function codeForWindow(secret: string, memberId: string, window: number): Promise<string> {
  const key = await importKey(secret);
  const message = new TextEncoder().encode(`${memberId}:${window}`);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
  return truncate(sig);
}

export function generateCode(secret: string, memberId: string, ms: number = Date.now()): Promise<string> {
  return codeForWindow(secret, memberId, windowFor(ms));
}

/** Keeps digits only, so "123 456" and "123-456" are accepted. */
export function cleanCodeInput(input: string): string {
  return input.replace(/\D/g, "");
}

export type VerifyResult = { ok: true; drift: -1 | 0 | 1 } | { ok: false };

function sameCode(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checks a spoken code against the previous, current and next 30-second windows. */
export async function verifyCode(
  secret: string,
  memberId: string,
  input: string,
  ms: number = Date.now(),
): Promise<VerifyResult> {
  const code = cleanCodeInput(input);
  if (code.length !== CODE_DIGITS || !isValidSecret(secret)) return { ok: false };
  const now = windowFor(ms);
  let match: VerifyResult = { ok: false };
  // Check every window (no early exit) so timing does not reveal which one matched.
  for (const drift of VERIFY_WINDOWS) {
    const expected = await codeForWindow(secret, memberId, now + drift);
    if (sameCode(expected, code) && !match.ok) match = { ok: true, drift };
  }
  return match;
}
