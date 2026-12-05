import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/backdrop/Backdrop";
import { FamilyApp } from "@/components/family/FamilyApp";
import { FamilyHeroArt } from "@/components/family/FamilyHeroArt";
import { hasFamilyImage } from "@/lib/assets";

export const metadata: Metadata = {
  title: "Pehchaan Code | Pehchaan",
  description: "A voice can be copied. Your family's secret code cannot. Check a caller's Pehchaan code before you pay.",
};

export default function FamilyPage() {
  return (
    <>
      <Backdrop variant="family" />
      <SiteHeader current="/family" />
      <main className="flex-1">
        <FamilyApp heroArt={<FamilyHeroArt imageAvailable={hasFamilyImage()} />} />
      </main>
      <Footer />
    </>
  );
}
