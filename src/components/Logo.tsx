import Link from "next/link";

/** Shield mark: a voice waveform that resolves into a check, "a voice, verified". */
export function LogoMark({ className = "h-11 w-11" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center rounded-[14px] bg-lime-400 text-neutral-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.45),inset_0_0_0_1px_rgb(0_0_0/0.1)] ${className}`}
    >
      <svg viewBox="0 0 32 32" className="h-[66%] w-[66%]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 3.5l10 4v7.2c0 6.3-4.2 11.3-10 13.3-5.8-2-10-7-10-13.3V7.5l10-4z" strokeWidth="2.2" />
        <path d="M9.5 16h1.6l1.4-3 1.8 6 1.7-4.2 1.5 2.6 4.8-5.4" strokeWidth="2.1" />
      </svg>
    </span>
  );
}

export function Logo() {
  return (
    <Link href="/" className="group inline-flex min-h-16 items-center gap-3 rounded-xl pr-3" aria-label="Pehchaan home">
      <LogoMark className="h-11 w-11 transition group-hover:bg-lime-300" />
      <span className="flex flex-col leading-none">
        <span className="text-[22px] font-bold tracking-tight text-white">Pehchaan</span>
        <span className="mt-1 hidden text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-400 min-[400px]:block">
          Scam call shield
        </span>
      </span>
    </Link>
  );
}
