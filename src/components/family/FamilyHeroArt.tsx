import Image from "next/image";
import { FAMILY_IMAGE } from "@/lib/assets";

/** Decorative emblem above the Family Code title: two line-drawn hands reaching. Renders nothing if the artwork is absent. */
export function FamilyHeroArt({ imageAvailable }: { imageAvailable: boolean }) {
  if (!imageAvailable) return null;
  return (
    <div data-testid="family-art" aria-hidden="true" className="pointer-events-none relative -mb-2 flex h-44 justify-center sm:h-56">
      {/* The artwork is white lines on black: inverted and multiplied, it becomes soft olive lines on cream. */}
      <div className="relative h-full aspect-[980/1250] [mask-image:radial-gradient(closest-side,black_55%,transparent_100%)]">
        <Image
          src={FAMILY_IMAGE}
          alt=""
          fill
          loading="eager"
          sizes="200px"
          className="object-cover opacity-55 mix-blend-multiply [filter:invert(1)_grayscale(1)_sepia(0.35)_hue-rotate(50deg)_contrast(1.15)]"
        />
      </div>
    </div>
  );
}
