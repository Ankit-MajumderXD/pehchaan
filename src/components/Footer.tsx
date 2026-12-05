import { LogoMark } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-10 border-t border-line bg-gradient-to-b from-ink-1/40 to-ink-0">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-5 py-10 text-center sm:px-8">
        <div className="flex items-center gap-3">
          <LogoMark className="h-8 w-8 rounded-[10px]" />
          <span className="text-base font-semibold uppercase tracking-[0.18em] text-neutral-400">Pehchaan</span>
        </div>
        <p className="text-balance font-serif text-2xl italic text-neutral-200">
          AI can clone a voice. <span className="text-lime-200">It can&apos;t clone a secret.</span>
        </p>
        <p className="max-w-xl text-base leading-relaxed text-neutral-400">
          Pehchaan flags patterns, it does not prove fraud. Report cyber fraud:{" "}
          <a href="tel:1930" className="font-semibold text-neutral-100 underline decoration-lime-400/60 underline-offset-4 hover:decoration-lime-300">1930</a>
          {" / "}
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-neutral-100 underline decoration-lime-400/60 underline-offset-4 hover:decoration-lime-300"
          >
            cybercrime.gov.in
          </a>
        </p>
      </div>
    </footer>
  );
}
