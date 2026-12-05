// Trusted contact helpers. Pure functions: no storage, no network.
// The contact is kept only in this browser's localStorage (see useTrustedContact).

export type TrustedContact = {
  name: string;
  /** E.164 format, for example +919876543210. */
  phone: string;
};

export const CONTACT_STORAGE_KEY = "pehchaan.trustedContact.v1";
export const NAME_MAX_LENGTH = 40;
export const WHATSAPP_MESSAGE = "I'm receiving a suspicious call. Please call me now.";

const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/**
 * Accepts a 10-digit Indian mobile number (optionally with +91, 91 or a leading 0),
 * or an international number starting with "+". Spaces, dashes, dots and brackets are ignored.
 * Returns the number in E.164 format, or null if it is not valid.
 */
export function normalisePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^\+?[\d\s\-().]+$/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+")) {
    if (digits.startsWith("91")) {
      const local = digits.slice(2);
      return INDIAN_MOBILE.test(local) ? `+91${local}` : null;
    }
    return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;
  }

  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);

  return INDIAN_MOBILE.test(digits) ? `+91${digits}` : null;
}

export function normaliseName(input: string): string | null {
  const name = input.trim().replace(/\s+/g, " ");
  if (name.length === 0 || name.length > NAME_MAX_LENGTH) return null;
  return name;
}

/** Validates both fields. Returns the cleaned contact, or a plain-English error per field. */
export function validateContact(
  name: string,
  phone: string,
): { ok: true; contact: TrustedContact } | { ok: false; nameError?: string; phoneError?: string } {
  const cleanName = normaliseName(name);
  const cleanPhone = normalisePhone(phone);
  if (cleanName && cleanPhone) return { ok: true, contact: { name: cleanName, phone: cleanPhone } };
  return {
    ok: false,
    nameError: cleanName ? undefined : "Please type their name.",
    phoneError: cleanPhone
      ? undefined
      : "Please type a 10-digit mobile number, or an international number starting with +.",
  };
}

/** Reads a stored contact. Anything malformed is treated as "no contact saved". */
export function parseContact(raw: string | null): TrustedContact | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return null;
    const { name, phone } = data as Record<string, unknown>;
    if (typeof name !== "string" || typeof phone !== "string") return null;
    const result = validateContact(name, phone);
    return result.ok ? result.contact : null;
  } catch {
    return null;
  }
}

export function telHref(e164: string): string {
  return `tel:${e164}`;
}

export function whatsappHref(e164: string, message: string = WHATSAPP_MESSAGE): string {
  return `https://wa.me/${e164.replace(/^\+/, "")}?text=${encodeURIComponent(message)}`;
}

/** +919876543210 -> "+91 98765 43210". Other numbers are shown as stored. */
export function formatPhone(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}
