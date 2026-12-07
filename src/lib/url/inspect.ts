// Looks at a link's structure, offline. It never opens, fetches or submits the link anywhere, so it
// cannot see redirects or the page itself. An unusual address is a reason to be careful, not proof
// that a site is malicious.

export type UrlTone = "red" | "amber" | "neutral";
export type UrlFinding = { id: string; title: string; detail: string; tone: UrlTone };

export type UrlReport = {
  /** The link exactly as found in the text. */
  raw: string;
  /** Parsed and normalised, or null if it could not be parsed safely. */
  href: string | null;
  hostname: string | null;
  /** The hostname as a person would read it (Unicode). */
  displayHost: string | null;
  findings: UrlFinding[];
};

/** Common link shorteners: they hide where a link really goes. */
export const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "rb.gy", "cutt.ly", "is.gd", "ow.ly", "shorturl.at", "tiny.cc",
  "rebrand.ly", "t.ly", "s.id", "v.gd", "buff.ly", "bl.ink", "short.io", "lnkd.in", "shorte.st", "adf.ly",
]);

/**
 * Brands scammers imitate, with well-known domains that belong to them. Not exhaustive: a brand
 * name on any other site is flagged for checking, not called fake. Addresses under .bank.in (a zone
 * RBI restricts to regulated banks) are not flagged as bank look-alikes.
 */
export const PROTECTED_BRANDS: readonly { name: string; tokens: string[]; official: string[] }[] = [
  { name: "State Bank of India", tokens: ["sbi", "onlinesbi", "statebank"], official: ["sbi.co.in", "onlinesbi.sbi"] },
  { name: "HDFC Bank", tokens: ["hdfc", "hdfcbank"], official: ["hdfcbank.com", "hdfc.com"] },
  { name: "ICICI Bank", tokens: ["icici", "icicibank"], official: ["icicibank.com"] },
  { name: "Axis Bank", tokens: ["axisbank"], official: ["axisbank.com"] },
  { name: "Paytm", tokens: ["paytm"], official: ["paytm.com", "paytm.in"] },
  { name: "PhonePe", tokens: ["phonepe"], official: ["phonepe.com"] },
  { name: "Google Pay", tokens: ["gpay", "googlepay"], official: ["pay.google.com", "google.com"] },
  { name: "NPCI / BHIM", tokens: ["npci", "bhim"], official: ["npci.org.in", "bhimupi.org.in"] },
  { name: "Aadhaar (UIDAI)", tokens: ["uidai", "aadhaar", "aadhar"], official: ["uidai.gov.in", "myaadhaar.uidai.gov.in"] },
  { name: "Income Tax Department", tokens: ["incometax", "itr"], official: ["incometax.gov.in", "incometaxindia.gov.in"] },
  { name: "India Post", tokens: ["indiapost"], official: ["indiapost.gov.in"] },
  { name: "Amazon", tokens: ["amazon"], official: ["amazon.in", "amazon.com"] },
  { name: "Flipkart", tokens: ["flipkart"], official: ["flipkart.com"] },
  { name: "WhatsApp", tokens: ["whatsapp"], official: ["whatsapp.com", "wa.me"] },
];

/** Top-level domains often seen in throwaway scam sites. Seeing one is only a caution. */
const CHEAP_TLDS = new Set(["xyz", "top", "click", "link", "loan", "win", "work", "rest", "cfd", "sbs", "icu", "buzz", "monster", "zip", "mov", "live", "online", "site", "shop", "info"]);

const URL_IN_TEXT = /(?<![@\w./-])(?:https?:\/\/|www\.)[^\s<>"'`]+|(?<![@\w./-])(?:[a-z0-9-]+\.)+(?:com|in|net|org|co|xyz|top|ly|gl|me|io|info|site|online|live|click|link|shop|gov\.in|co\.in|nic\.in)\b(?:\/[^\s<>"'`]*)?/giu;

/** Links found in a block of text, in order, without duplicates. Trailing punctuation is trimmed. */
export function extractUrls(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(URL_IN_TEXT)) {
    const raw = m[0].replace(/[).,;:!?\]»”’]+$/u, "");
    if (raw.includes("@") && !raw.includes("/")) continue; // an email address, not a link
    if (!out.includes(raw)) out.push(raw);
  }
  return out.slice(0, 20);
}

/** Decode punycode labels (xn--) to Unicode. Small RFC 3492 decoder, so no dependency is needed. */
export function punycodeToUnicode(host: string): string {
  return host
    .split(".")
    .map((label) => (label.toLowerCase().startsWith("xn--") ? decodeLabel(label.slice(4)) ?? label : label))
    .join(".");
}

function decodeLabel(input: string): string | null {
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  let n = 128, i = 0, bias = 72;
  const basicEnd = input.lastIndexOf("-");
  const output = basicEnd > 0 ? [...input.slice(0, basicEnd)].map((c) => c.codePointAt(0)!) : [];
  let pos = basicEnd > 0 ? basicEnd + 1 : 0;
  const digit = (c: number) => (c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base);
  while (pos < input.length) {
    const oldi = i;
    let w = 1;
    for (let k = base; ; k += base) {
      if (pos >= input.length) return null;
      const d = digit(input.charCodeAt(pos++));
      if (d >= base) return null;
      i += d * w;
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (d < t) break;
      w *= base - t;
    }
    const len = output.length + 1;
    let delta = oldi === 0 ? Math.floor((i - oldi) / damp) : (i - oldi) >> 1;
    delta += Math.floor(delta / len);
    let k = 0;
    while (delta > ((base - tMin) * tMax) >> 1) {
      delta = Math.floor(delta / (base - tMin));
      k += base;
    }
    bias = k + Math.floor(((base - tMin + 1) * delta) / (delta + skew));
    n += Math.floor(i / len);
    i %= len;
    if (n > 0x10ffff) return null;
    output.splice(i++, 0, n);
  }
  return String.fromCodePoint(...output);
}

/** Letters scammers swap to make a name look right: 0 for o, 1 for l, rn for m, and so on. */
export function skeleton(s: string): string {
  return s
    .toLowerCase()
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/[0]/g, "o")
    .replace(/[1|!]/g, "l")
    .replace(/[3]/g, "e")
    .replace(/[4@]/g, "a")
    .replace(/[5$]/g, "s")
    .replace(/[7]/g, "t")
    .replace(/[^a-z]/g, "");
}

function isIPv4(host: string) {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
}

/** The registrable part of a hostname, roughly (handles .co.in / .gov.in style suffixes). */
export function registrableDomain(host: string): string {
  const parts = host.split(".");
  if (parts.length <= 2) return host;
  const twoLevel = /^(?:co|gov|nic|net|org|ac|edu|res|gen|firm|ind|bank)\.in$|^(?:co|org|gov|ac)\.uk$|^com\.au$/;
  const lastTwo = parts.slice(-2).join(".");
  return twoLevel.test(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
}

function endsWithDomain(host: string, domain: string) {
  return host === domain || host.endsWith("." + domain);
}

export function inspectUrl(raw: string): UrlReport {
  const findings: UrlFinding[] = [];
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return {
      raw,
      href: null,
      hostname: null,
      displayHost: null,
      findings: [{ id: "unparseable", title: "This does not look like a normal web address", detail: "It could not be read as a link. Do not type it into your browser.", tone: "amber" }],
    };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    findings.push({ id: "scheme", title: "Not a normal web link", detail: `It uses "${url.protocol}", which can run code or open apps. Do not open it.`, tone: "red" });
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const display = punycodeToUnicode(host);
  const bare = host.replace(/^\[|\]$/g, "");

  if (isIPv4(bare) || bare.includes(":") || /^\d{8,10}$/.test(bare) || /^0x[0-9a-f]+$/i.test(bare)) {
    findings.push({ id: "ip-address", title: "Uses a number instead of a name", detail: "Real banks and government sites use names, not raw internet addresses.", tone: "red" });
  }
  if (host.split(".").some((l) => l.startsWith("xn--")) || /[^\x00-\x7f]/.test(display)) {
    const mixed = /[a-z]/i.test(display) && /[^\x00-\x7f]/.test(display);
    findings.push({
      id: "unicode-host",
      title: mixed ? "Mixes look-alike letters from other alphabets" : "Uses non-English letters in the address",
      detail: `It reads as "${display}" but is really "${host}". Look-alike letters are a common trick to copy a real name.`,
      tone: mixed ? "red" : "amber",
    });
  }
  if (url.username || url.password || raw.includes("@")) {
    findings.push({ id: "userinfo", title: "Contains an @ sign", detail: "Everything before the @ is ignored by the browser. This trick hides the real site.", tone: "red" });
  }
  if (SHORTENERS.has(host)) {
    findings.push({ id: "shortener", title: "A shortened link", detail: "It hides where it really goes. Pehchaan does not open it to find out.", tone: "amber" });
  }

  const reg = registrableDomain(host);
  const regName = reg.split(".")[0] ?? "";
  const restrictedBankZone = host.endsWith(".bank.in");
  for (const brand of PROTECTED_BRANDS) {
    if (brand.official.some((d) => endsWithDomain(host, d))) continue;
    if (restrictedBankZone && /bank|sbi|hdfc|icici|axis/i.test(brand.name)) continue;
    const hostSkeleton = skeleton(host);
    const mentioned = brand.tokens.some((t) => hostSkeleton.includes(t));
    if (mentioned) {
      const inName = brand.tokens.some((t) => skeleton(regName).includes(t));
      findings.push({
        id: `lookalike-${brand.tokens[0]}`,
        title: `Uses the name "${brand.name}" but is not its official site`,
        detail: inName
          ? `The address is "${reg}", not ${brand.official[0]}. Look-alike names are often used to copy real brands.`
          : `"${brand.name}" appears only in the front part; the real site here is "${reg}".`,
        tone: "red",
      });
      break;
    }
  }
  if (/gov|sarkar|yojana|pmkisan|pm-kisan/.test(host) && !/\.gov\.in$|\.nic\.in$/.test(host)) {
    findings.push({ id: "fake-gov", title: "Looks governmental, but is not a .gov.in site", detail: "Indian government websites end in .gov.in or .nic.in.", tone: "red" });
  }

  const labels = host.split(".");
  if (labels.length >= 5) {
    findings.push({ id: "many-subdomains", title: "An unusually long address", detail: "Many dots and parts can push the real site name out of view.", tone: "amber" });
  }
  if (/-{2,}/.test(host) || (host.match(/-/g)?.length ?? 0) >= 3) {
    findings.push({ id: "many-hyphens", title: "Many hyphens in the name", detail: "Names like secure-login-verify-update are common in fake sites.", tone: "amber" });
  }
  const tld = labels[labels.length - 1] ?? "";
  if (CHEAP_TLDS.has(tld)) {
    findings.push({ id: "cheap-tld", title: `Ends in ".${tld}"`, detail: "This ending is cheap and often used by short-lived sites. That alone proves nothing.", tone: "neutral" });
  }
  if (url.protocol === "http:") {
    findings.push({ id: "no-https", title: "Not a secure (https) link", detail: "Never enter details on a page that is not https.", tone: "amber" });
  }
  if (raw.length > 120) {
    findings.push({ id: "long", title: "A very long link", detail: "Long links can hide the real destination.", tone: "neutral" });
  }
  if (/\.(?:apk|exe|scr|bat|msi)(?:$|[?#])/i.test(url.pathname)) {
    findings.push({ id: "app-download", title: "Downloads an app file", detail: "Installing apps from links is how scammers take control of phones.", tone: "red" });
  }

  return { raw, href: url.href, hostname: host, displayHost: display, findings };
}
