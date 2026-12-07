import Link from "next/link";

/** The Pehchaan mark (a family gathered together), from public/assets/logo-mark.png. */
export const LOGO_MARK = "/assets/logo-mark.png";

/**
 * The mark is a transparent PNG used as a mask, so it takes the brand colours (a seafoam to deep sage
 * gradient) and stays crisp at any size.
 */
export function LogoMark({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-[linear-gradient(150deg,#8fb8ab_0%,#657d68_60%,#4f6553_100%)] ${className}`}
      style={{
        maskImage: `url(${LOGO_MARK})`,
        WebkitMaskImage: `url(${LOGO_MARK})`,
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

export function Logo() {
  return (
    <Link href="/" className="group inline-flex min-h-16 items-center gap-3 rounded-full pr-3" aria-label="Pehchaan home">
      <LogoMark className="h-12 w-12 transition-transform duration-300 group-hover:scale-105" />
      <span className="flex flex-col leading-none">
        <span className="font-serif text-[28px] leading-none text-olive">Pehchaan</span>
        <span className="mt-1 hidden text-[11px] font-semibold uppercase tracking-[0.16em] text-olive-soft min-[400px]:block">
          Your safety companion
        </span>
      </span>
    </Link>
  );
}
