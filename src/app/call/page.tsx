import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/backdrop/Backdrop";
import { CallCoach } from "@/components/call/CallCoach";

export const metadata: Metadata = {
  title: "Call Protection | Pehchaan",
  description: "Stay calm. Stay in control. Put a suspicious call on speaker and Pehchaan helps you recognise pressure tactics, right on your phone.",
};

export default function CallPage() {
  return (
    <>
      <Backdrop variant="call" />
      <SiteHeader current="/call" />
      <main className="flex-1">
        <CallCoach />
      </main>
      <Footer />
    </>
  );
}
