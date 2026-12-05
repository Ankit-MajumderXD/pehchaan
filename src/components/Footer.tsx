import { ShieldCheck } from "./icons";

export function Footer() {
  return (
    <footer className="mt-8 border-t border-line bg-ink-0/60">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-5 py-8 text-center sm:px-8">
        <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">
          <ShieldCheck size={16} className="text-blue-400" />
          Pehchaan
        </p>
        <p className="max-w-xl text-base leading-relaxed text-slate-400">
          Pehchaan flags patterns, it does not prove fraud. Report cyber fraud:{" "}
          <a href="tel:1930" className="font-semibold text-slate-100 underline decoration-blue-400/60 underline-offset-4 hover:decoration-blue-300">1930</a>
          {" / "}
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-slate-100 underline decoration-blue-400/60 underline-offset-4 hover:decoration-blue-300"
          >
            cybercrime.gov.in
          </a>
        </p>
      </div>
    </footer>
  );
}
