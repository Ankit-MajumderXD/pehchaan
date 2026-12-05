import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { SimpleMode } from "@/components/simple/SimpleMode";

export default function Home() {
  return (
    <>
      <SiteHeader current="/" />
      <main className="flex-1">
        <SimpleMode />
      </main>
      <Footer />
    </>
  );
}
