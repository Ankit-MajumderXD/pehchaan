import Link from "next/link";

export function Logo() {
  return (
    <Link
      href="/"
      className="group inline-flex min-h-16 items-center gap-3 rounded-xl pr-3"
      aria-label="Pehchaan home"
    >
      <span
        aria-hidden="true"
        className="relative grid h-11 w-11 place-items-center rounded-[14px] bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-[0_8px_24px_-8px_rgb(59_130_246/0.8),inset_0_1px_0_rgb(255_255_255/0.25)] transition group-hover:shadow-[0_10px_30px_-8px_rgb(99_102_241/0.9),inset_0_1px_0_rgb(255_255_255/0.3)]"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6L12 3z" />
          <path d="M8.8 12.2l2.2 2.2 4.4-4.6" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[22px] font-bold tracking-tight text-white">Pehchaan</span>
        <span className="mt-1 hidden text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400 min-[400px]:block">
          Scam call shield
        </span>
      </span>
    </Link>
  );
}
