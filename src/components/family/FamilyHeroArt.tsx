import Image from "next/image";
import { FAMILY_IMAGE } from "@/lib/assets";

/** Decorative emblem above the Family Code title: two wireframe hands reaching. Renders nothing if the artwork is absent. */
export function FamilyHeroArt({ imageAvailable }: { imageAvailable: boolean }) {
  if (!imageAvailable) return null;
  return (
    <div data-testid="family-art" aria-hidden="true" className="pointer-events-none relative -mb-1 flex h-48 justify-center sm:h-60">
      {/* Wrapper matches the artwork's aspect ratio, so the radial fade reaches its real edges. */}
      <div className="relative h-full aspect-[980/1250] [mask-image:radial-gradient(closest-side,black_50%,transparent_100%)]">
        <Image
          src={FAMILY_IMAGE}
          alt=""
          fill
          loading="eager"
          sizes="200px"
          className="object-cover opacity-90 mix-blend-screen [filter:grayscale(1)_contrast(2)_brightness(0.9)]"
        />
      </div>
    </div>
  );
}
