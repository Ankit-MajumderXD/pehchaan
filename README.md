# Pehchaan

**AI can clone a voice. It can't clone a secret.**

Pehchaan helps people recognise and stop a scam call while it is happening, before any money or personal details are lost. It works in the browser, on the phone the person already has, with no account and no app install.

Built for PromptWars x Quad Bengaluru (Hack2Skill, Google for Developers).

> Live demo: _link to be added after deployment_

---

## The problem

Scammers in India now use a short clip of someone's voice from social media to clone it. They call a parent or grandparent pretending to be a son, daughter or grandchild in trouble:

> "Papa, I had an accident. Don't tell Mummy. Send money on UPI right now."

The voice sounds right. The caller creates panic, demands secrecy, keeps the victim on the line and pushes for an immediate payment.

We chose the **hook stage** of the scam cycle, focused on this **cloned-relative "family emergency" call**. The same engine also flags fake police and "digital arrest" pressure, but the relative-voice scam is the one we go deep on.

## Who it is for

People who are scared, rushed and often not comfortable with technology, such as elderly parents and first-time smartphone users. They need help in the moment, not afterwards. So every screen has one clear message and one big action, large text (22px and up in Simple mode), buttons at least 64px tall, high contrast and no jargon. Every warning ends with someone to contact: a trusted person, or the 1930 helpline.

## Features (four routes)

| Route | What it does |
|---|---|
| `/` **Simple mode** | One big button, then three yes/no questions (optionally read aloud). A full-screen red, amber or green verdict, then one-tap Call or WhatsApp to a saved trusted person, and Call 1930. No network needed. |
| `/call` **Live Call Coach** | Put the suspicious call on speaker. Choose the language the caller is speaking, English (India, `en-IN`) or Hindi (India, `hi-IN`), and the browser's speech recognition turns speech into a live transcript. Pehchaan checks it for six scam-hook signals, highlights suspicious phrases, shows the risk level and says what to do next. Includes three **simulated** demo calls (English, Hinglish, fake police) that need no microphone, and a "Check a message" tab for pasted SMS or WhatsApp text. |
| `/family` **Pehchaan Code** | Family members pair their phones once (QR code or link). Each phone shows its own 6-digit code that changes every 30 seconds. When someone calls claiming to be family, ask for their code and check it. A wrong code is treated as a scam. A correct code confirms identity, but a request for money is still flagged. `/family?verify=1` opens the checker directly and includes a simulated practice. |
| `/help` **Lost money? Act now** | Golden-hour guidance for someone who has already paid: Call 1930, report at cybercrime.gov.in, call your bank, keep evidence, beware fake "recovery agents", report the number on Sanchar Saathi (Chakshu). A short form builds an incident summary on the phone to copy into a report. |

## How it works

### Scam analysis (deterministic, on the device)

All scoring happens in `src/lib/rules/score.ts`, using fixed English, Hinglish (romanised Hindi) and Hindi (Devanagari script) patterns in `src/lib/rules/patterns.ts`. Devanagari patterns matter because browser recognition set to Hindi writes words in Devanagari, often including English loanwords such as "ओटीपी" (OTP). There is no AI model in this decision, so every result can be explained.

| Signal | Weight | Example phrases |
|---|---|---|
| Payment | 30 | send money, UPI, OTP, PIN, screen share, "paise bhejo" |
| Secrecy | 25 | don't tell anyone, stay on the line, "kisi ko mat batana" |
| Authority | 20 | police, CBI, customs, RBI, courier parcel |
| Fear | 20 | accident, hospital, arrested, account blocked |
| Urgency | 15 | right now, immediately, "abhi", "jaldi" |
| Pretext | 10 | new number, phone broke, friend's phone |

Each signal counts once. Combinations add points (secrecy plus payment: +15; authority plus video call or arrest: +20, flagged as a "digital arrest" pattern). A family claim combined with a payment request tells the user to ask for the Pehchaan code. Levels: 0–24 Low, 25–49 Medium, 50–74 High, 75+ Critical. Any OTP, PIN or screen-share request is at least High. The screen shows the level and the exact words that triggered it, never a bare number.

### Pehchaan Code (family verification)

- Each family has a 32-byte secret from `crypto.getRandomValues`, stored only in each member's browser (`localStorage`).
- Code = HMAC-SHA256(secret, `memberId:floor(time / 30s)`), truncated to 6 digits (TOTP-style, Web Crypto API).
- Verification accepts the previous, current and next 30-second window to allow for small clock differences.
- A phone only ever shows its own code, never another member's.
- The pairing link puts the secret after `#`, which browsers never send to a server. The secret is never displayed as text.

## Technology

- Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4
- Browser APIs: Web Speech (recognition and read-aloud), Web Crypto, Clipboard, `localStorage`
- `qrcode` for the pairing QR code
- Tests: Node's built-in test runner (`node --test`), no extra test framework
- Hosting: Vercel (static pages). No database, no login, no backend services.

## Run locally

Requirements: Node.js 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run lint
npm run build && npm start
```

No environment variables are needed for the current build.

Speech recognition and Web Crypto need a secure context: `localhost` or HTTPS.

## Privacy and security

- **No server processing of user data.** Scam analysis, code generation and the incident summary all run in the browser.
- **No transcripts or recordings are saved.** The transcript lives only in page memory and is cleared on reset or when the page closes.
- **Only two things are stored, both in `localStorage` on the user's own phone:** the trusted contact (name and number) and the family record (family name, member names, secret). Both can be removed in the app.
- **Incident details on `/help` are never stored.** They disappear on reload.
- **Pehchaan never asks for OTPs, PINs, passwords or card numbers.**
- **Pasted or spoken text is treated as untrusted data.** It is only matched against patterns, never executed or sent anywhere.
- **Everything simulated is labelled "Simulated".** Demo names and numbers are synthetic.

## Limitations

- **No voice-clone or deepfake detection.** Pehchaan cannot tell whether a voice is real or AI-generated. It recognises the words and pressure tactics scammers use, and gives families a shared secret code to check identity.
- **Rule-based, deterministic analysis.** It can miss scams that use unfamiliar wording, and it can flag innocent conversations that use the same words. A result is a warning, not proof of fraud.
- **Browser speech recognition varies.** It is not available in every browser (it works best in Chrome), it can mishear words, and Hindi support varies by browser. Pehchaan does not offer full Hinglish speech recognition: with either language setting, mixed Hindi and English speech may be written down incorrectly or partly missed, and some browsers, including Chrome, send audio to the browser maker's online speech service to turn it into text. Pehchaan itself does not upload anything.
- **Pehchaan Code depends on device clocks** (about ±30 seconds is tolerated), and on members adding each other with the same name. The pairing QR code and link contain the family secret, so they must be shared only with family.
- **Link-outs only.** Pehchaan is not connected to 1930, cybercrime.gov.in, Sanchar Saathi, any bank or any telecom operator. It does not file reports.

## Emergency resources (India)

- **1930**: National Cyber Crime Helpline (financial fraud). Call as soon as possible.
- **https://cybercrime.gov.in**: National Cyber Crime Reporting Portal.
- **https://sancharsaathi.gov.in**: Sanchar Saathi. Report suspected fraud calls and messages through Chakshu.
- **Your bank**: use only the number on your card, in the official app or on the official website.

## Responsible use

Pehchaan flags patterns. It does not prove fraud, and it does not replace the police, your bank or official helplines. If you have lost money or shared details, call 1930 and your bank immediately. Do not use Pehchaan to monitor anyone without their knowledge.
