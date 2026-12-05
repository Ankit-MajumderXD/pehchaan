import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/backdrop/Backdrop";
import { SimpleMode } from "@/components/simple/SimpleMode";
import { HomeVisual } from "@/components/simple/HomeVisual";
import { hasHeroImage } from "@/lib/assets";

export default function Home() {
  return (
    <>
      <Backdrop variant="home" />
      <SiteHeader current="/" />
      <main className="flex-1">
        <SimpleMode heroVisual={<HomeVisual imageAvailable={hasHeroImage()} />} />
      </main>
      <Footer />
    </>
  );
}
