import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { HelpGuide } from "@/components/help/HelpGuide";

export const metadata: Metadata = {
  title: "Lost money? Get help now | Pehchaan",
  description: "Lost money to a scam call? Call 1930, call your bank, keep evidence and report at cybercrime.gov.in.",
};

export default function HelpPage() {
  return (
    <>
      <SiteHeader current="/help" />
      <main className="flex-1">
        <HelpGuide />
      </main>
      <Footer />
    </>
  );
}
