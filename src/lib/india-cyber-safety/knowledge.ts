// Curated, versioned cyber-safety guidance for India, from public official sources.
// This is a static knowledge layer written into the app. It is NOT a connection to I4C, NCRP, police,
// bank or telecom systems, and it does not imply endorsement by any government body.

export const KNOWLEDGE_VERSION = "1.0.0";
/** When the source links were last checked as reachable. The guidance is general public advice, not quoted text. */
export const LAST_REVIEWED = "2026-12-07";

export type Source = { name: string; url: string };

export type Resource = {
  id: string;
  title: string;
  /** What it is for, in plain words. */
  use: string;
  action: { label: string; href: string };
  source: Source;
};

export type GuidanceEntry = { id: string; title: string; steps: string[]; source: Source };

export type FraudCategory = { id: string; title: string; signs: string[]; advice: string; source: Source };

const NCRP: Source = { name: "National Cyber Crime Reporting Portal", url: "https://cybercrime.gov.in" };
const SANCHAR: Source = { name: "Sanchar Saathi (Department of Telecommunications)", url: "https://www.sancharsaathi.gov.in" };
const CERTIN: Source = { name: "CERT-In", url: "https://www.cert-in.org.in" };
const MHA: Source = { name: "Ministry of Home Affairs", url: "https://www.mha.gov.in" };

export const RESOURCES: readonly Resource[] = [
  {
    id: "helpline-1930",
    title: "1930: National Cyber Crime Helpline",
    use: "For financial cyber fraud. Call as soon as possible after money leaves your account: quick reports give the best chance of stopping it.",
    action: { label: "Call 1930", href: "tel:1930" },
    source: NCRP,
  },
  {
    id: "ncrp",
    title: "cybercrime.gov.in",
    use: "The official portal to report cyber crime online, including financial fraud, and to track your complaint.",
    action: { label: "Open cybercrime.gov.in", href: "https://cybercrime.gov.in" },
    source: NCRP,
  },
  {
    id: "chakshu",
    title: "Chakshu on Sanchar Saathi",
    use: "Report suspected fraud calls, SMS and WhatsApp messages (for example fake KYC, impersonation or fake job offers).",
    action: { label: "Open Sanchar Saathi", href: "https://www.sancharsaathi.gov.in" },
    source: SANCHAR,
  },
  {
    id: "cert-in",
    title: "CERT-In",
    use: "India's national agency for cyber security incidents, with public advisories on current threats.",
    action: { label: "Open CERT-In", href: "https://www.cert-in.org.in" },
    source: CERTIN,
  },
];

export const EVIDENCE_GUIDANCE: GuidanceEntry = {
  id: "evidence",
  title: "Keep the evidence",
  steps: [
    "Take screenshots of the messages, the caller's number and any payment screens.",
    "Note transaction references (UTR), amounts, dates and times.",
    "Do not delete chats, SMS or call history.",
    "Keep bank statements and payment receipts.",
  ],
  source: NCRP,
};

export const REPORTING_GUIDANCE: GuidanceEntry = {
  id: "reporting",
  title: "If you lost money",
  steps: [
    "Call 1930 straight away.",
    "Call your bank on the number printed on your card or in its official app, and ask them to block the transaction.",
    "File a complaint at cybercrime.gov.in.",
    "Never pay anyone who promises to recover your money for a fee.",
  ],
  source: NCRP,
};

export const FRAUD_CATEGORIES: readonly FraudCategory[] = [
  {
    id: "digital-arrest",
    title: "Fake police and 'digital arrest'",
    signs: ["Video call from 'police' or 'CBI'", "Threat of arrest", "Demand to stay on the call", "Transfer to a 'safe account'"],
    advice: "Indian agencies do not arrest people over video calls or ask for money to close a case. Hang up and call 1930.",
    source: MHA,
  },
  {
    id: "kyc-banking",
    title: "KYC, bank and UPI fraud",
    signs: ["'Your account will be blocked'", "Request for OTP, PIN or password", "UPI collect requests", "Links to 'update KYC'"],
    advice: "Banks never ask for your OTP, PIN or password. Contact your bank only through its official app or the number on your card.",
    source: NCRP,
  },
  {
    id: "family-emergency",
    title: "Fake family emergency",
    signs: ["A relative's voice in trouble", "'Don't tell anyone'", "Money needed right now", "A new or borrowed number"],
    advice: "Hang up and call the person on the number you already have saved.",
    source: NCRP,
  },
  {
    id: "jobs",
    title: "Job and work-from-home fraud",
    signs: ["Guaranteed job or easy earnings", "Registration or training fee", "Tasks that pay at first, then ask you to deposit"],
    advice: "Genuine employers do not ask you to pay to get a job.",
    source: SANCHAR,
  },
  {
    id: "government-scheme",
    title: "Fake government schemes and refunds",
    signs: ["Free laptop, cash grant or subsidy 'for everyone'", "Registration links not ending in .gov.in", "Fee to claim a refund"],
    advice: "Check schemes only on official .gov.in websites. Government refunds never need a fee or your OTP.",
    source: NCRP,
  },
];

/** What Pehchaan is not connected to, said plainly wherever results are shown. */
export const NOT_CONNECTED =
  "Pehchaan is an independent safety assistant. It is not connected to 1930, cybercrime.gov.in, the police, banks or telecom operators, and it does not file reports.";

export function resourcesFor(ids: readonly string[]): Resource[] {
  return ids.map((id) => RESOURCES.find((r) => r.id === id)).filter((r): r is Resource => Boolean(r));
}
