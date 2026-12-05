// Builds a plain-text incident summary the person can copy into a 1930 call, cybercrime.gov.in or a bank complaint.
// Pure function: nothing is stored or sent anywhere.

export type IncidentFields = {
  amount: string;
  paidTo: string;
  reference: string;
  /** From <input type="datetime-local">, e.g. "2026-12-05T10:30", or free text. */
  time: string;
  callerNumber: string;
};

export const EMPTY_INCIDENT: IncidentFields = { amount: "", paidTo: "", reference: "", time: "", callerNumber: "" };

export const FIELD_MAX = 120;
const NOT_KNOWN = "Not known";

/** One line, no control characters, limited length. */
export function cleanField(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, FIELD_MAX);
}

/** "50000" or "Rs 50,000.50" -> "₹50,000.50". Anything that is not a number is kept as typed. */
export function formatAmount(value: string): string {
  const v = cleanField(value);
  if (!v) return NOT_KNOWN;
  const digits = v.replace(/(?:rs\.?|inr|₹|,|\s)/gi, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(digits)) return v;
  const [whole, paise] = digits.split(".");
  const formatted = Number(whole).toLocaleString("en-IN");
  return `₹${formatted}${paise ? "." + paise.padEnd(2, "0") : ""}`;
}

const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "5 Dec 2026, 10:30" — written out, so it reads the same on every phone. */
export function formatDateTime(d: Date): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatTime(value: string): string {
  const v = cleanField(value);
  if (!v) return NOT_KNOWN;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v);
  if (!m) return v;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return Number.isNaN(d.getTime()) ? v : formatDateTime(d);
}

export function hasAnyDetail(fields: IncidentFields): boolean {
  return Object.values(fields).some((v) => cleanField(v).length > 0);
}

export function buildIncidentSummary(fields: IncidentFields, preparedAt: Date): string {
  const or = (v: string) => cleanField(v) || NOT_KNOWN;
  return [
    "CYBER FRAUD INCIDENT SUMMARY",
    `Prepared by the victim on ${formatDateTime(preparedAt)} (local time)`,
    "",
    `Amount transferred: ${formatAmount(fields.amount)}`,
    `Paid to (UPI ID / bank account): ${or(fields.paidTo)}`,
    `Transaction reference (UTR / ref no.): ${or(fields.reference)}`,
    `Approximate time of transaction: ${formatTime(fields.time)}`,
    `Suspected caller's number: ${or(fields.callerNumber)}`,
    "",
    "I request that this transaction be blocked and the money held.",
    "Screenshots, messages and transaction records are kept as evidence.",
  ].join("\n");
}
