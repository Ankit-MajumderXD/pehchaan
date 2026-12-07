import { LogoMark } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-12 bg-cream-deep">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-5 py-12 text-center sm:px-8">
        <div className="flex items-center gap-3">
          <LogoMark className="h-8 w-8" />
          <span className="font-serif text-[24px] text-olive">Pehchaan</span>
        </div>
        <p className="text-balance font-serif text-[26px] italic leading-snug text-olive">
          AI can clone a voice. <span className="text-sage-ink">It can&apos;t clone a secret.</span>
        </p>
        <p className="max-w-xl text-[17px] leading-relaxed text-olive-soft">
          Pehchaan flags patterns, it does not prove fraud. Report cyber fraud:{" "}
          <a href="tel:1930" className="link text-olive">
            1930
          </a>
          {" / "}
          <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer" className="link text-olive">
            cybercrime.gov.in
          </a>
        </p>
        <a href="/demo" data-testid="footer-demo" className="link text-[16px]">
          Try the Live Demo Lab (simulated calls)
        </a>
        <p className="max-w-xl text-[15px] leading-relaxed text-olive-soft">
          Pehchaan is an independent safety assistant. It is not an official government service and is not connected to
          1930, the police or any bank.
        </p>
      </div>
    </footer>
  );
}
