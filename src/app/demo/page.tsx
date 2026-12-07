import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/backdrop/Backdrop";
import { DemoLab } from "@/components/demo/DemoLab";

export const metadata: Metadata = {
  title: "Pehchaan Live Demo Lab",
  description: "See how a scam unfolds and watch Pehchaan respond: simulated calls, live transcript and real-time safety alerts. All audio is simulated.",
};

export default function DemoPage() {
  return (
    <>
      <Backdrop variant="call" />
      <main className="flex-1">
        <DemoLab />
      </main>
      <Footer />
    </>
  );
}
