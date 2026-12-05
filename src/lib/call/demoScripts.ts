// Scripted demo calls. Synthetic names, no real phone numbers. Shown as "Simulated" in the UI.

export type DemoScript = {
  id: string;
  title: string;
  lines: readonly string[];
};

export const DEMO_SCRIPTS: readonly DemoScript[] = [
  {
    id: "family-en",
    title: "'Son' in an accident (English)",
    lines: [
      "Hello Papa? It's me, Rohan. I'm calling from a friend's phone.",
      "Papa, I had an accident. I'm in the hospital.",
      "The doctor says I need surgery. Please, I am in big trouble.",
      "Send money on UPI right now. Fifty thousand rupees.",
      "Don't tell Mummy. Don't call anyone, please. Stay on the line.",
    ],
  },
  {
    id: "family-hi",
    title: "'Daughter' with a new number (Hinglish)",
    lines: [
      "Hello Mummy, main Ananya. Mera phone kharab ho gaya, yeh naya number hai.",
      "Mummy, accident ho gaya. Main hospital mein hoon.",
      "Abhi jaldi paise bhejo, doctor wait kar rahe hain.",
      "Google Pay pe bhej do, turant.",
      "Papa ko mat batana. Kisi ko mat batana, please.",
    ],
  },
  {
    id: "digital-arrest",
    title: "Fake police 'digital arrest' (English)",
    lines: [
      "This is Inspector Verma from the Cyber Crime cell.",
      "A courier parcel in your name was found with drugs.",
      "You are under digital arrest. Stay on the video call.",
      "Do not tell anyone in your family. This is confidential.",
      "Transfer your money to the RBI safe account immediately for verification.",
    ],
  },
];

export function getDemoScript(id: string): DemoScript | undefined {
  return DEMO_SCRIPTS.find((s) => s.id === id);
}
