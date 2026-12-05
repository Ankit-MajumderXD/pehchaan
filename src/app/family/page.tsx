import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { FamilyApp } from "@/components/family/FamilyApp";

export const metadata: Metadata = {
  title: "Pehchaan Code | Pehchaan",
  description: "A voice can be copied. Your family's secret code cannot. Check a caller's Pehchaan code before you pay.",
};

export default function FamilyPage() {
  return (
    <>
      <SiteHeader current="/family" />
      <main className="flex-1">
        <FamilyApp />
      </main>
      <Footer />
    </>
  );
}
