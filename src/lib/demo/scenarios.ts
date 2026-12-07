// Built-in scenarios for the Live Demo Lab. Every script is fictional: no real bank, police officer or
// family member is named or imitated. Edit the scripts here; nothing else hard-codes them.
// Results are NOT stored here: the demo runs each script through the real detection engine (score.ts).

import type { RiskLevel, Stage } from "../../types/analysis.ts";

export type DemoLanguage = "en-IN" | "hi-IN" | "hinglish";
export type VoiceStyle = "natural" | "synthetic";

export type DemoScenario = {
  id: string;
  name: string;
  /** Who the simulated caller pretends to be. */
  caller: string;
  language: DemoLanguage;
  /** The presentation style suggested for this scenario (the presenter can change it). */
  voiceStyle: VoiceStyle;
  /** The script, one sentence per entry. Sentences become transcript segments and are what the engine analyses. */
  script: readonly string[];
  /**
   * Optional: the same sentences written for a Hindi voice to pronounce naturally (Devanagari), matched
   * word for word with the script so the transcript stays in step. Used only when a Hindi voice is chosen;
   * the transcript still shows the script.
   */
  spoken?: readonly string[];
  /** Warning signs the engine is expected to find (checked by tests, never used to fake results). */
  expectedStages: readonly Stage[];
  /** Risk levels the engine is expected to reach on the full script. */
  expectedRisk: readonly RiskLevel[];
  precautions: readonly string[];
  /**
   * Optional prerecorded audio in /public (for example "/demo-audio/bank.mp3"). Not used by the built-in
   * scenarios: they use the browser's own speech synthesis. Never fetched from the internet.
   */
  audioSrc?: string;
};

export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  {
    id: "fake-bank",
    name: "Fake bank caller",
    caller: "Pretends to be your bank's security team",
    language: "en-IN",
    voiceStyle: "natural",
    script: [
      "Hello sir, I'm calling from your bank's security department.",
      "Your account will be blocked in ten minutes.",
      "Please tell me your OTP immediately so I can protect your account.",
      "Don't disconnect this call.",
    ],
    expectedStages: ["AUTHORITY", "FEAR", "PAYMENT", "URGENCY", "SECRECY"],
    expectedRisk: ["HIGH", "CRITICAL"],
    precautions: [
      "Never share your OTP.",
      "Do not follow instructions from an unsolicited caller.",
      "End the suspicious interaction.",
      "Contact your bank through its official number.",
    ],
  },
  {
    id: "police",
    name: "Police impersonation",
    caller: "Pretends to be from the cybercrime department",
    language: "en-IN",
    voiceStyle: "synthetic",
    script: [
      "We are calling from the cybercrime department.",
      "Your identity has been linked to a suspicious transaction.",
      "You must transfer the verification amount immediately.",
      "Do not inform your family.",
    ],
    expectedStages: ["AUTHORITY", "FEAR", "PAYMENT", "URGENCY", "SECRECY"],
    expectedRisk: ["HIGH", "CRITICAL"],
    precautions: [
      "Do not transfer money.",
      "Do not share personal information.",
      "Verify through official government channels.",
      "Do not trust threats from an unsolicited caller.",
    ],
  },
  {
    id: "family-emergency",
    name: "Family emergency scam",
    caller: "Pretends to be a relative in trouble",
    language: "en-IN",
    voiceStyle: "natural",
    script: [
      "Please listen, I need money urgently.",
      "I'm in trouble and cannot explain everything right now.",
      "Send the money to this account.",
      "Please don't tell anyone at home.",
    ],
    expectedStages: ["URGENCY", "FEAR", "PAYMENT", "SECRECY"],
    expectedRisk: ["HIGH", "CRITICAL"],
    precautions: [
      "Call the family member using a saved number.",
      "Verify with another trusted family member.",
      "Do not transfer money under pressure.",
      "Use the Family Code if you have paired your phones.",
    ],
  },
  {
    id: "hinglish-upi",
    name: "Hinglish UPI scam",
    caller: "Pretends to be UPI or bank support",
    language: "hinglish",
    voiceStyle: "natural",
    script: [
      "Sir, aapka UPI account block hone wala hai.",
      "Verification ke liye apna UPI PIN bata dijiye.",
      "Abhi payment approve karo, warna account band ho jayega.",
      "Kisi ko mat batana.",
    ],
    spoken: [
      "सर, आपका यूपीआई अकाउंट ब्लॉक होने वाला है।",
      "वेरिफिकेशन के लिए अपना यूपीआई पिन बता दीजिए।",
      "अभी पेमेंट अप्रूव करो, वरना अकाउंट बंद हो जाएगा।",
      "किसी को मत बताना।",
    ],
    expectedStages: ["PAYMENT", "FEAR", "URGENCY", "SECRECY"],
    expectedRisk: ["HIGH", "CRITICAL"],
    precautions: [
      "Never share your UPI PIN.",
      "Never approve an unexpected collect request.",
      "Verify through the official UPI or bank application.",
      "Stop communicating with the suspicious caller.",
    ],
  },
  {
    id: "safe",
    name: "Safe conversation",
    caller: "A genuine appointment reminder",
    language: "en-IN",
    voiceStyle: "natural",
    script: [
      "Hello, I'm calling to remind you about your appointment tomorrow.",
      "Please check the official email for the details.",
      "Never share your OTP or banking PIN with anyone.",
    ],
    expectedStages: [],
    expectedRisk: ["LOW"],
    precautions: [
      "This call shows no strong warning signs, but still verify anything unexpected.",
      "Protective advice like 'never share your OTP' is a good sign, not a scam.",
    ],
  },
];

export function getScenario(id: string): DemoScenario | undefined {
  return DEMO_SCENARIOS.find((s) => s.id === id);
}

export const SIMULATED_LABEL = "SIMULATED DEMO AUDIO — NOT A REAL CALL";
