import Link from "next/link";
import { AlertTriangle, ArrowRight, ExternalLink, Phone } from "@/components/icons";

// Link-outs only. Pehchaan is not connected to 1930 or cybercrime.gov.in.
export function EmergencyHelp() {
  return (
    <section
      aria-labelledby="emergency-help"
      className="relative overflow-hidden rounded-[28px] border border-red-400/30 bg-gradient-to-b from-red-500/[0.12] to-red-950/20 p-6 shadow-[0_20px_50px_-30px_rgb(239_68_68/0.6)] sm:p-8"
    >
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-red-400/40 bg-red-500/15 text-red-200">
          <AlertTriangle size={22} />
        </span>
        <div>
          <h2 id="emergency-help" className="text-2xl font-bold">
            Lost money or shared details?
          </h2>
          <p className="mt-2 text-[22px] leading-relaxed text-slate-200">
            If you suspect financial cyber fraud, report it immediately.
          </p>
        </div>
      </div>
      <a href="tel:1930" data-testid="call-1930" className="btn btn-danger mt-6">
        <Phone size={24} />
        Call 1930
      </a>
      <a
        href="https://cybercrime.gov.in/"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="cybercrime-link"
        className="btn btn-outline-red mt-3 font-semibold"
      >
        Report at cybercrime.gov.in
        <ExternalLink size={20} />
      </a>
      <Link
        href="/help"
        data-testid="help-steps-link"
        className="btn mt-3 font-semibold text-red-100 hover:bg-red-500/10"
      >
        What to do now, step by step
        <ArrowRight size={22} />
      </Link>
    </section>
  );
}
