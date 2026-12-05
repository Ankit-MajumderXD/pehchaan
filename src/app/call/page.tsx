import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { CallCoach } from "@/components/call/CallCoach";

export const metadata: Metadata = {
  title: "Live Call Coach | Pehchaan",
  description: "Put a suspicious call on speaker. Pehchaan warns you about scam tricks, right on your phone.",
};

export default function CallPage() {
  return (
    <>
      <SiteHeader current="/call" />
      <main className="flex-1">
        <CallCoach />
      </main>
      <Footer />
    </>
  );
}
