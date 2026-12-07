import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/backdrop/Backdrop";
import { ImageCheck } from "@/components/image/ImageCheck";

export const metadata: Metadata = {
  title: "Image Trust Check | Pehchaan",
  description: "Check a screenshot or payment picture for common scam signs, right on your phone. Nothing is uploaded.",
};

export default function ImageCheckPage() {
  return (
    <>
      <Backdrop variant="help" />
      <SiteHeader current="/image-check" />
      <main className="flex-1">
        <ImageCheck />
      </main>
      <Footer />
    </>
  );
}
