import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/backdrop/Backdrop";
import { MediaCheckApp } from "@/components/media/MediaCheckApp";

export const metadata: Metadata = {
  title: "Media Check | Pehchaan",
  description: "Check a recording, a video or your camera view for scam tactics, on your device. Not a deepfake detector.",
};

export default function MediaCheckPage() {
  return (
    <>
      <Backdrop variant="call" />
      <SiteHeader current="/media-check" />
      <main className="flex-1">
        <MediaCheckApp />
      </main>
      <Footer />
    </>
  );
}
