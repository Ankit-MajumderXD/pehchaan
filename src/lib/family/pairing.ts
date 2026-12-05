// Pairing payload: base64url JSON {v:1, familyName, secret}, shared as a QR code or a /family#join=... link.
// The link uses the "#" part, which browsers never send to a server.

import { fromBase64Url, isValidSecret, toBase64Url } from "./code.ts";

export const PAIRING_VERSION = 1;
export const FAMILY_NAME_MAX = 40;
export const MEMBER_NAME_MAX = 30;
/** Longer than any valid payload; anything bigger is rejected before decoding. */
const PAYLOAD_MAX_LENGTH = 400;

export type PairingData = { familyName: string; secret: string };

export type PairingParse =
  | { ok: true; data: PairingData }
  | { ok: false; error: string };

const BROKEN = "This family link is broken or incomplete. Ask your family member to share it again.";

/** Trims and collapses spaces. Returns null if empty or too long. */
export function cleanName(input: unknown, max: number): string | null {
  if (typeof input !== "string") return null;
  const name = input.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!name || name.length > max) return null;
  // No control characters.
  if (/[\u0000-\u001f\u007f]/.test(name)) return null;
  return name;
}

export function encodePairing(data: PairingData): string {
  const json = JSON.stringify({ v: PAIRING_VERSION, familyName: data.familyName, secret: data.secret });
  return toBase64Url(new TextEncoder().encode(json));
}

export function parsePairing(payload: string): PairingParse {
  if (typeof payload !== "string" || !payload || payload.length > PAYLOAD_MAX_LENGTH) {
    return { ok: false, error: BROKEN };
  }
  const bytes = fromBase64Url(payload.trim());
  if (!bytes) return { ok: false, error: BROKEN };
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, error: BROKEN };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return { ok: false, error: BROKEN };
  const { v, familyName, secret } = data as Record<string, unknown>;
  if (v !== PAIRING_VERSION) {
    return { ok: false, error: "This family link was made by a different version of Pehchaan. Ask for a new link." };
  }
  const name = cleanName(familyName, FAMILY_NAME_MAX);
  if (!name || !isValidSecret(secret)) return { ok: false, error: BROKEN };
  return { ok: true, data: { familyName: name, secret } };
}

/** Full link to open on the other phone. */
export function pairingLink(origin: string, data: PairingData): string {
  return `${origin}/family#join=${encodePairing(data)}`;
}

/** Reads "#join=..." from a URL hash. null if there is no join part. */
export function joinPayloadFromHash(hash: string): string | null {
  const m = /(?:^#|&)join=([^&]*)/.exec(hash);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return ""; // malformed escape: treated as a broken link
  }
}

/** Accepts a pasted full link, a "#join=..." fragment or the bare payload. */
export function payloadFromPastedText(text: string): string {
  const t = text.trim();
  const hashAt = t.indexOf("#");
  if (hashAt >= 0) return joinPayloadFromHash(t.slice(hashAt)) ?? "";
  return t.replace(/^join=/, "");
}
