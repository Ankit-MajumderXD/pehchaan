// Drafts an email asking for help after cyber fraud: to a police cyber crime cell, or to the person's bank.
// Pure function: nothing is stored or sent. Pehchaan never sends the email and is not connected to any
// police, government or bank system. The person chooses the recipient and sends it from their own email app.
// The draft never contains (or asks for) an OTP, PIN, password, CVV or card number.

import { cleanField, formatAmount, formatDateTime, formatTime, type IncidentFields } from "./summary.ts";

export type EmailRecipient = "cyber-cell" | "bank";

/** Extra, optional details for the email. Kept only in page memory. */
export type SenderDetails = {
  name: string;
  phone: string;
  bank: string;
  /** A few sentences in the person's own words. */
  story: string;
  /** Acknowledgement number from 1930 or cybercrime.gov.in, if they already reported. */
  complaintNumber: string;
};

export const EMPTY_SENDER: SenderDetails = { name: "", phone: "", bank: "", story: "", complaintNumber: "" };

export const STORY_MAX = 800;

export type EmailDraft = { subject: string; body: string };

/** Where each email should go, in words. Pehchaan does not invent or pre-fill addresses. */
export const RECIPIENT_GUIDANCE: Record<EmailRecipient, { label: string; where: string }> = {
  "cyber-cell": {
    label: "Police cyber crime cell",
    where:
      "Send it to your state police cyber crime cell's official email address. You can find it on your state police website or on cybercrime.gov.in.",
  },
  bank: {
    label: "My bank",
    where:
      "Send it to the official grievance or fraud email shown on your bank's website or app. Never use an address sent to you by a caller or in a message.",
  },
};

/** The person's own words: control characters removed, kept short, paragraphs preserved. */
export function cleanStory(value: string): string {
  return value
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, STORY_MAX);
}

/** Luhn checksum, which real card numbers pass (so UTR and complaint numbers are left alone). */
export function passesLuhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Card numbers, OTP-like codes and PINs must never be passed on in a draft, even if typed by mistake. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b\d(?:[ -]?\d){12,18}\b/g, (m) => {
      const digits = m.replace(/\D/g, "");
      return [15, 16, 19].includes(digits.length) && passesLuhn(digits) ? "[card number removed]" : m;
    })
    .replace(/\b(otp|pin|cvv|password|passcode)\b(\s*(?:is|was|:|=|-)?\s*)\S+/gi, "$1$2[removed]");
}

export function buildAssistanceEmail(
  fields: IncidentFields,
  sender: SenderDetails,
  preparedAt: Date,
  recipient: EmailRecipient,
): EmailDraft {
  const v = (s: string) => cleanField(s);
  const amount = v(fields.amount) ? formatAmount(fields.amount) : "";
  const when = v(fields.time) ? formatTime(fields.time) : "";
  const bank = v(sender.bank);

  const subjectParts = [recipient === "bank" ? "Urgent: unauthorised transaction" : "Request for assistance: online financial fraud"];
  if (amount) subjectParts.push(`of ${amount}`);
  if (when) subjectParts.push(`on ${when}`);
  const subject = subjectParts.join(" ") + (recipient === "bank" ? ", request to block and hold funds" : "");

  const greeting = recipient === "bank" ? "Dear Customer Care / Fraud Team" + (bank ? ` (${bank})` : "") + "," : "Dear Sir/Madam,";
  const opening =
    recipient === "bank"
      ? "I am a customer and I have been the victim of an online fraud. I request you to urgently block the transaction below, hold the funds in the receiving account if possible, and secure my account."
      : "I am writing to report an online financial fraud and to request your assistance. I was deceived by a person who contacted me and made me transfer money.";

  const details = [
    `Amount transferred: ${amount || "Not known"}`,
    `Paid to (UPI ID / bank account): ${v(fields.paidTo) || "Not known"}`,
    `Transaction reference (UTR / ref no.): ${v(fields.reference) || "Not known"}`,
    `Date and time of transaction: ${when || "Not known"}`,
    `Suspected fraudster's phone number: ${v(fields.callerNumber) || "Not known"}`,
  ];
  if (bank && recipient === "cyber-cell") details.push(`My bank: ${bank}`);
  if (v(sender.complaintNumber)) details.push(`Complaint / acknowledgement number (1930 or cybercrime.gov.in): ${v(sender.complaintNumber)}`);

  const story = redactSecrets(cleanStory(sender.story));

  const requests =
    recipient === "bank"
      ? [
          "1. Block or reverse the transaction above if possible, and raise a fraud dispute.",
          "2. Ask the receiving bank to hold the money in the beneficiary account.",
          "3. Secure my account and advise me on next steps.",
          "4. Share a reference number for this complaint.",
        ]
      : [
          "1. Register my complaint and take the necessary action.",
          "2. Ask the concerned bank(s) to freeze or hold the money in the beneficiary account.",
          "3. Guide me on any further steps or documents needed.",
        ];

  const signature = [v(sender.name) || "[Your name]", v(sender.phone) ? `Phone: ${v(sender.phone)}` : "Phone: [Your phone number]"];

  const body = [
    greeting,
    "",
    opening,
    "",
    "Details of the incident:",
    ...details.map((d) => `- ${d}`),
    ...(story ? ["", "What happened:", story] : []),
    "",
    "I request you to:",
    ...requests,
    "",
    "I have kept screenshots of the messages, call history and payment records, and can share them when needed.",
    "",
    "Thank you.",
    "",
    "Regards,",
    ...signature,
    `Written on ${formatDateTime(preparedAt)}`,
  ].join("\n");

  return { subject: redactSecrets(subject), body: redactSecrets(body) };
}

/** A mailto: link that opens the person's email app with the subject and body filled in (no recipient). */
export function mailtoHref(draft: EmailDraft): string {
  return `mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
}

/** Subject and body as one block, for copying. */
export function emailAsText(draft: EmailDraft): string {
  return `Subject: ${draft.subject}\n\n${draft.body}`;
}
