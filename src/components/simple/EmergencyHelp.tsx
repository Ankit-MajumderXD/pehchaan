import Link from "next/link";
import { AlertTriangle, ArrowRight, ExternalLink, Phone } from "@/components/icons";

// Link-outs only. Pehchaan is not connected to 1930 or cybercrime.gov.in.
export function EmergencyHelp() {
  return (
    <section
      aria-labelledby="emergency-help"
      className="relative overflow-hidden rounded-[28px] border border-lime-400/25 bg-ink-1 p-6 sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-lime-400/40 bg-lime-400/10 text-lime-400">
          <AlertTriangle size={22} />
        </span>
        <div>
          <h2 id="emergency-help" className="text-2xl font-bold">
            Lost money or shared details?
          </h2>
          <p className="mt-2 text-[22px] leading-relaxed text-neutral-200">
            If you suspect financial cyber fraud, report it immediately.
          </p>
        </div>
      </div>
      <a href="tel:1930" data-testid="call-1930" className="btn btn-primary mt-6">
        <Phone size={24} />
        Call 1930
      </a>
      <a
        href="https://cybercrime.gov.in/"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="cybercrime-link"
        className="btn btn-outline-lime mt-3 font-semibold"
      >
        Report at cybercrime.gov.in
        <ExternalLink size={20} />
      </a>
      <Link
        href="/help"
        data-testid="help-steps-link"
        className="btn mt-3 font-semibold text-neutral-100 hover:bg-white/5"
      >
        What to do now, step by step
        <ArrowRight size={22} />
      </Link>
    </section>
  );
}
