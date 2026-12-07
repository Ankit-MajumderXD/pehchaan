# Pehchaan

**AI can clone a voice. It can't clone a secret.**

Pehchaan helps people recognise and stop a scam call while it is happening, before any money or personal details are lost. It works in the browser, on the phone the person already has, with no account and no app install.

Built for PromptWars x Quad Bengaluru (Hack2Skill, Google for Developers).

> **Live demo:** https://pehchaan-fista.vercel.app

**Challenge vertical:** scam prevention, **hook stage**. Pehchaan focuses on the cloned-voice "family emergency" call, where a scammer pretends to be a relative in trouble and pushes for money before the victim can check.

---

## The problem

Scammers in India now use a short clip of someone's voice from social media to clone it. They call a parent or grandparent pretending to be a son, daughter or grandchild in trouble:

> "Papa, I had an accident. Don't tell Mummy. Send money on UPI right now."

The voice sounds right. The caller creates panic, demands secrecy, keeps the victim on the line and pushes for an immediate payment.

We chose the **hook stage** of the scam cycle, focused on this **cloned-relative "family emergency" call**. The same engine also flags fake police and "digital arrest" pressure, but the relative-voice scam is the one we go deep on.

## Who it is for

People who are scared, rushed and often not comfortable with technology, such as elderly parents and first-time smartphone users. They need help in the moment, not afterwards. So every screen has one clear message and one big action, large text (22px and up in Simple mode), buttons at least 64px tall, high contrast and no jargon. Every warning ends with someone to contact: a trusted person, or the 1930 helpline.

## Approach and decision-making

The brief said: pick one stage of the scam cycle, go deep, and help people stop the scam before money or data is lost. These are the choices we made and why.

- **The hook stage, not the approach.** The hook is when the pressure is on and the money is about to move: a familiar voice, panic, secrecy and a demand to pay now. Help at this moment can stop the loss directly.
- **Recognise tactics, not voices.** Pehchaan does not detect cloned or AI-generated voices, and it does not try to. A cloned voice can sound exactly right. The tactics behind it (urgency, secrecy, a payment demand, a "new number" story) stay the same, and those can be spotted in the words alone.
- **Deterministic rules for the risk score.** Scoring uses fixed English, Hinglish and Hindi patterns with fixed weights (see [How it works](#how-it-works)). It runs entirely on the phone, works without an internet connection, and gives the same answer every time. Every warning shows the exact words that triggered it, so the result can be explained and checked. No AI model, external API or server is involved in scoring.
- **An independent identity check: the Pehchaan Code.** Rules can only flag pressure; they cannot prove who is calling. So families share a secret once, and each phone shows a 6-digit code that changes every 30 seconds. Asking a caller for their code checks identity through a separate channel, one a voice clone cannot copy. A wrong code is treated as a scam. A correct code confirms identity, but a request for money is still flagged.
- **Designed for a scared, rushed user.** Simple mode asks three yes/no questions with large text and big buttons, and ends with one-tap actions: call or WhatsApp a trusted person, or call 1930. Scammers win by isolating the victim, so breaking that isolation is a core feature.
- **Link out, do not pretend.** Pehchaan is not connected to 1930, banks or government portals. It sends people to the official channels.

## Features

| Route | What it does |
|---|---|
| `/` **Simple mode** | One big button, then three yes/no questions (optionally read aloud). A full-screen red, amber or green verdict, then one-tap Call or WhatsApp to a saved trusted person, and Call 1930. No network needed. |
| `/call` **Live Call Coach** | Put the suspicious call on speaker. Choose the language the caller is speaking, English (India, `en-IN`) or Hindi (India, `hi-IN`), and the browser's speech recognition turns speech into a live transcript. Pehchaan checks it for six scam-hook signals, highlights suspicious phrases, shows the risk level and says what to do next. Includes three **simulated** demo calls (English, Hinglish, fake police) that need no microphone, and a "Check a message" tab for pasted SMS or WhatsApp text. |
| `/family` **Pehchaan Code** | Family members pair their phones once (QR code or link). Each phone shows its own 6-digit code that changes every 30 seconds. When someone calls claiming to be family, ask for their code and check it. A wrong code is treated as a scam. A correct code confirms identity, but a request for money is still flagged. `/family?verify=1` opens the checker directly and includes a simulated practice. |
| `/help` **Lost money? Act now** | Golden-hour guidance for someone who has already paid: Call 1930, report at cybercrime.gov.in, call your bank, keep evidence, beware fake "recovery agents", report the number on Sanchar Saathi (Chakshu). A short form builds an incident summary on the phone to copy into a report. |
| `/message-check` **Message Check** | Paste a forwarded WhatsApp or SMS message or a link, share it from another app (installed app share sheet), or upload a screenshot whose words are read on the device. Rules cover government-scheme claims, KYC and UPI fraud, job fees, forward pressure, viral claims and payment screenshots, plus offline link inspection (look-alike brands, punycode and mixed-script hostnames, IP addresses, shorteners, `@` tricks). Links are never opened. Three outcomes: No strong warning signs, Needs verification, High concern. |
| `/media-check` **Media Check** | Upload audio (MP3, WAV, M4A, WebM, OGG) or video (MP4, WebM, MOV) up to 100 MB, validated by file signature. Speech is transcribed on the device with Whisper (whisper.cpp WebAssembly, model downloaded only when the user asks); up to 24 video stills are read with on-device OCR. A live camera mode reads text on screens or paper (manual, or one still every 2.5 seconds). A timeline shows when each warning sign appeared. Not a deepfake detector. |
| `/demo` **Live Demo Lab** | Five simulated scam calls (fake bank, police impersonation, family emergency, Hinglish UPI, and a safe call), spoken by the browser's own voice while the transcript appears word by word and goes through the same detection engine as the Call Coach. Live notices, guidance, timeline and precautions; optional auto-stop at a critical warning (demo playback only); presentation mode. Clearly labelled as simulated. |
| `/image-check` **Image Trust Check** | Screenshot and payment-picture check with metadata inspection; words can now be read on the device with OCR. |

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
- Browser APIs: Web Speech (recognition and read-aloud), Web Audio, getUserMedia (microphone level, camera), Web Crypto, Clipboard, Cache Storage, `localStorage`
- `qrcode` for the pairing QR code
- `@transcribe/transcriber` + `@transcribe/shout` (Transcribe.js, whisper.cpp WebAssembly, MIT) for on-device transcription of uploaded files. Needs cross-origin isolation (COOP/COEP headers in `next.config.ts`). Models: ggml tiny-q5_1 (32 MB) or base-q5_1 (60 MB), downloaded from Hugging Face only when the user taps the button, then kept in Cache Storage.
- `tesseract.js` (Apache-2.0) for on-device OCR, English + Hindi. Worker and core are served from this site (`public/vendor`, copied by `scripts/copy-vendor.mjs` before `dev`/`build`); language data (~4.3 MB) comes from jsDelivr on first use.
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

## Testing

```bash
npm test           # unit tests (Node's built-in test runner)
npm run lint       # ESLint
npm run build      # production build of all four routes
```

Verified result on the current version: **241 of 241 unit tests pass**, lint reports no problems, and the production build succeeds for all seven routes.

| Test file | Tests | What it covers |
|---|---|---|
| `src/lib/rules/score.test.ts` | 27 | Stage weights, combinations, overrides, risk levels, coach actions, evidence quotes |
| `src/lib/rules/hindi.test.ts` | 16 | Hindi (Devanagari) and Hinglish examples: fake police and digital arrest, family emergency money requests, OTP and PIN requests, secrecy and urgency, bank impersonation, false positives |
| `src/lib/family/family.test.ts` | 31 | Pehchaan Code: 32-byte secret, HMAC-SHA256 codes checked against an RFC 4226 test vector, 30-second rotation, ±1 window tolerance, pairing links (secret kept after `#`), stored family data, and how a failed or matching code affects the risk level |
| `src/lib/call/call.test.ts` | 20 | Speech recognition support and language order, listening and simulated-call session state, pasted-message scoring, phrase highlighting |
| `src/lib/call/listener.test.ts` | 13 | Speech recognition controller with a fake recogniser: language set before start, restarts, errors and error codes |
| `src/lib/orb/orb.test.ts` | 20 | Voice orb state machine (idle, listening, speaking, silence, processing, warning, critical, unavailable), sound-level maths, smoothing, and animation-frame cleanup |
| `src/lib/audio/micMeter.test.ts` | 10 | Microphone meter with fake browser APIs: permission denied, unsupported browser, tracks stopped and audio context closed on stop, restart, stop during the permission prompt |
| `src/lib/image/image.test.ts` | 21 | Image Trust Check: upload validation, file-type sniffing, metadata reading, and rule-based outcomes |
| `src/lib/transcription/transcription.test.ts` | 21 | Transcript segments (partial to final, no duplicates), browser speech provider, one-session manager, Whisper file provider and model download/caching |
| `src/lib/intelligence/detection.test.ts` | 16 | Context-aware detection (protective advice, negation, conditions), English/Hindi/Hinglish phrases, alerts and the detection timeline |
| `src/lib/message/message.test.ts` | 18 | Forwarded-message rules, outcomes, URL inspection (look-alikes, punycode, IP, shorteners), knowledge module sources |
| `src/lib/media/media.test.ts` | 14 | Media validation by signature and size, frame sampling and de-duplication, camera lifecycle, OCR text quality |
| `src/lib/privacy.test.ts` | 8 | Source-level privacy guards: no logging, no hidden network calls, no media in storage, no HTML injection, cleanup paths |
| `src/lib/help/summary.test.ts` | 6 | Incident summary for reporting, including that it never asks for OTP, PIN, password or card number |

During development, the four routes were also checked in headless Chrome at 390px and 1280px wide (mobile and desktop), including the simulated calls, a simulated microphone in English and Hindi, family pairing and code checks, and reduced motion. Those browser scripts are not part of this repository.

## Privacy and security

- **No server processing of user data.** Scam analysis, code generation and the incident summary all run in the browser.
- **No transcripts or recordings are saved.** The transcript lives only in page memory and is cleared on reset or when the page closes.
- **Only two things are stored, both in `localStorage` on the user's own phone:** the trusted contact (name and number) and the family record (family name, member names, secret). Both can be removed in the app.
- **Incident details on `/help` are never stored.** They disappear on reload.
- **Pehchaan never asks for OTPs, PINs, passwords or card numbers.**
- **Pasted or spoken text is treated as untrusted data.** It is only matched against patterns, never executed or sent anywhere.
- **Everything simulated is labelled "Simulated".** Demo names and numbers are synthetic.

### Data flow for the new features

- **Live calls:** words come from the browser's speech recognition (Chrome uses Google's online speech service). The orb's sound level is measured locally. Words are scored on the device and never saved.
- **Uploaded media and screenshots:** read from local blob URLs, transcribed and OCR'd on the device, never uploaded. Blob URLs are revoked and the speech model is released when the page closes.
- **Downloads:** the only network requests the new features make are the speech model (Hugging Face) and OCR language data (jsDelivr), started by the user. No user content is sent with them.
- **Links** are inspected as text only: never opened, fetched or sent to a scanning service.

## Assumptions

- The person has a smartphone or computer with a modern browser. Live listening works best in Chrome; the rest of the app works in any modern browser.
- The suspicious call can be put on speaker near the phone running Pehchaan, or the message text can be pasted in.
- Family members set up the Pehchaan Code ahead of time by scanning a QR code or opening a link, and keep their phones' date and time set to automatic.
- The person can reach someone they trust, or the 1930 helpline, by phone.
- The scam is happening in India, in English, Hindi or a mix of the two.

## Limitations

- **No voice-clone or deepfake detection.** Pehchaan cannot tell whether a voice is real or AI-generated. It recognises the words and pressure tactics scammers use, and gives families a shared secret code to check identity.
- **Rule-based, deterministic analysis.** It can miss scams that use unfamiliar wording, and it can flag innocent conversations that use the same words. A result is a warning, not proof of fraud.
- **Browser speech recognition varies.** It is not available in every browser (it works best in Chrome), it can mishear words, and Hindi support varies by browser. Pehchaan does not offer full Hinglish speech recognition: with either language setting, mixed Hindi and English speech may be written down incorrectly or partly missed, and some browsers, including Chrome, send audio to the browser maker's online speech service to turn it into text. Pehchaan itself does not upload anything.
- **Pehchaan Code depends on device clocks** (about ±30 seconds is tolerated), and on members adding each other with the same name. The pairing QR code and link contain the family secret, so they must be shared only with family.
- **Link-outs only.** Pehchaan is not connected to 1930, cybercrime.gov.in, Sanchar Saathi, any bank or any telecom operator. It does not file reports.
- **Local Whisper is for files, not live calls.** Transcribe.js marks its streaming mode as experimental and too slow for real time, so live calls use browser speech recognition. In testing, the tiny model transcribed English well but turned Hindi speech into wrong English; the base model got Hindi words right but wrote them in Urdu script, which Pehchaan's patterns cannot read (the page warns when this happens).
- **OCR quality depends on the picture.** Blurry or low-contrast text may be misread; the page asks the user to correct or type the words.
- **Media Check is text and speech analysis only.** It cannot tell whether a face, voice or video is real, edited or AI-generated, and it does not recognise people.

## Emergency resources (India)

- **1930**: National Cyber Crime Helpline (financial fraud). Call as soon as possible.
- **https://cybercrime.gov.in**: National Cyber Crime Reporting Portal.
- **https://sancharsaathi.gov.in**: Sanchar Saathi. Report suspected fraud calls and messages through Chakshu.
- **Your bank**: use only the number on your card, in the official app or on the official website.

## Responsible use

Pehchaan flags patterns. It does not prove fraud, and it does not replace the police, your bank or official helplines. If you have lost money or shared details, call 1930 and your bank immediately. Do not use Pehchaan to monitor anyone without their knowledge.
