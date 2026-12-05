// Simple mode: three yes/no questions and a fixed, explainable verdict.
// No AI and no network: the verdict depends only on how many answers are "yes".

export const QUESTIONS = [
  "Are they asking you to send money, share an OTP or PIN, or install an app?",
  "Are they telling you to keep this secret, stay on the call, or not contact anyone?",
  "Are they claiming to be police, a bank, a government officer, or a family member in an emergency?",
] as const;

export type Verdict = "RED" | "AMBER" | "GREEN";

export function countYes(answers: readonly boolean[]): number {
  return answers.filter(Boolean).length;
}

/** 2 or 3 yes = RED, 1 yes = AMBER, 0 yes = GREEN. */
export function getVerdict(answers: readonly boolean[]): Verdict {
  const yes = countYes(answers);
  if (yes >= 2) return "RED";
  if (yes === 1) return "AMBER";
  return "GREEN";
}

export const VERDICT_COPY: Record<Verdict, { label: string; message: string }> = {
  RED: {
    label: "Warning",
    message: "Stop. These are common scam warning signs. Hang up and verify independently.",
  },
  AMBER: {
    label: "Caution",
    message: "Be careful. Pause and verify before doing anything.",
  },
  GREEN: {
    label: "Result",
    message:
      "No warning signs were identified by these questions. Still verify unexpected requests independently.",
  },
};
