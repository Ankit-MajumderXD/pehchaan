import Link from "next/link";
import { ArrowRight, ExternalLink, LifeBuoy, Phone } from "@/components/icons";

// Link-outs only. Pehchaan is not connected to 1930 or cybercrime.gov.in.
export function EmergencyHelp() {
  return (
    <section aria-labelledby="emergency-help" className="surface p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-peach-50 text-peach-700">
          <LifeBuoy size={22} />
        </span>
        <div>
          <h2 id="emergency-help" className="text-[23px] font-semibold leading-tight">
            Lost money or shared details?
          </h2>
          <p className="mt-2 text-[20px] leading-relaxed text-olive-soft">
            If you suspect financial cyber fraud, report it immediately.
          </p>
        </div>
      </div>
      <a href="tel:1930" data-testid="call-1930" className="btn btn-primary mt-6">
        <Phone size={22} />
        Call 1930
      </a>
      <a
        href="https://cybercrime.gov.in/"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="cybercrime-link"
        className="btn btn-soft mt-3"
      >
        Report at cybercrime.gov.in
        <ExternalLink size={19} />
      </a>
      <Link href="/help" data-testid="help-steps-link" className="btn btn-ghost mt-2">
        What to do now, step by step
        <ArrowRight size={20} />
      </Link>
    </section>
  );
}
