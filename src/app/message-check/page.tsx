import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/backdrop/Backdrop";
import { MessageCheckApp } from "@/components/message/MessageCheckApp";

export const metadata: Metadata = {
  title: "Message Check | Pehchaan",
  description: "Check a forwarded WhatsApp or SMS message, a link or a screenshot for warning signs, on your phone. Links are never opened.",
};

export default function MessageCheckPage() {
  return (
    <>
      <Backdrop variant="help" />
      <SiteHeader current="/message-check" />
      <main className="flex-1">
        <MessageCheckApp />
      </main>
      <Footer />
    </>
  );
}
