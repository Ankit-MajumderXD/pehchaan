// Golden Hour guidance. Link-outs only: Pehchaan does not submit reports or connect to banks, 1930 or any agency.

import { TrustedContactCard } from "@/components/simple/TrustedContactCard";
import {
  AlertTriangle,
  Building,
  Camera,
  Clock,
  ExternalLink,
  Info,
  MessageSquare,
  Phone,
  ShieldCheck,
} from "@/components/icons";
import { IncidentForm } from "./IncidentForm";

function Step({
  n,
  title,
  children,
  id,
  Icon,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
  id: string;
  Icon: typeof Phone;
}) {
  return (
    <section aria-labelledby={id} className="surface p-6 sm:p-7">
      <div className="flex items-start gap-4">
        <span className="icon-tile relative">
          <Icon size={22} />
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-blue-500 text-xs font-extrabold text-white ring-2 ring-ink-1"
          >
            {n}
          </span>
        </span>
        <h2 id={id} className="pt-1.5 text-2xl font-bold leading-tight">
          <span className="sr-only">Step {n}: </span>
          {title}
        </h2>
      </div>
      <div className="mt-4 space-y-3 text-[22px] leading-relaxed text-slate-200">{children}</div>
    </section>
  );
}

export function HelpGuide() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 pb-12 sm:px-8">
      <section className="animate-rise pt-2">
        <p className="eyebrow text-red-300">
          <Clock size={15} />
          The golden hour
        </p>
        <h1 className="mt-3 bg-gradient-to-b from-white to-slate-300 bg-clip-text text-4xl font-bold leading-tight tracking-tight text-transparent sm:text-5xl">
          Lost money? Act now.
        </h1>
        <p className="mt-4 text-[22px] leading-relaxed text-slate-300">
          The first hour matters most. Reporting quickly gives the best chance of stopping the money.
        </p>
      </section>

      <section
        aria-label="Report now"
        className="relative overflow-hidden rounded-[32px] border border-red-400/35 bg-gradient-to-b from-red-500/[0.16] to-red-950/30 p-5 shadow-[0_30px_80px_-40px_rgb(239_68_68/0.9)] sm:p-7"
      >
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full bg-red-500/30 blur-3xl" />
        <a
          href="tel:1930"
          data-testid="call-1930"
          className="btn btn-danger relative min-h-24 rounded-3xl text-[30px] font-extrabold motion-safe:animate-ring-pulse"
        >
          <Phone size={32} />
          Call 1930 now
        </a>
        <p className="relative mt-3 text-center text-lg text-red-100/80">National cyber fraud helpline. Free, 24 hours.</p>
        <a
          href="https://cybercrime.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="cybercrime-link"
          className="btn btn-outline-red relative mt-4 font-semibold"
        >
          Report at cybercrime.gov.in
          <ExternalLink size={20} />
        </a>
      </section>

      <Step n={1} id="step-bank" title="Call your bank right away" Icon={Building}>
        <p>
          Use the number on the back of your card, in your bank&apos;s official app, or on its official website. Ask
          them to block the transaction and freeze your account or card.
        </p>
        <p className="flex gap-2 text-lg text-slate-400">
          <Info size={20} className="mt-1 shrink-0" />
          Never use a bank number sent by the caller or found in a message.
        </p>
      </Step>

      <IncidentForm />

      <Step n={2} id="step-evidence" title="Keep all the evidence" Icon={Camera}>
        <ul className="space-y-3 [&>li]:flex [&>li]:gap-3">
          <li>
            <Camera size={22} className="mt-1.5 shrink-0 text-blue-300" />
            Take screenshots of the payment, the chat and the caller&apos;s number.
          </li>
          <li>
            <MessageSquare size={22} className="mt-1.5 shrink-0 text-blue-300" />
            Keep SMS, WhatsApp messages and call history. Do not delete them.
          </li>
          <li>
            <Building size={22} className="mt-1.5 shrink-0 text-blue-300" />
            Save bank statements and payment receipts.
          </li>
        </ul>
      </Step>

      <section
        aria-labelledby="fake-recovery"
        data-testid="fake-recovery-warning"
        className="flex gap-4 rounded-[28px] bg-gradient-to-br from-amber-300 to-amber-400 p-6 text-slate-950 shadow-[0_20px_50px_-30px_rgb(251_191_36/0.9)] sm:p-7"
      >
        <AlertTriangle size={30} strokeWidth={2.4} className="mt-0.5 shrink-0" />
        <div>
          <h2 id="fake-recovery" className="text-2xl font-extrabold">
            Beware of fake “recovery agents”
          </h2>
          <p className="mt-2 text-[22px] font-semibold leading-relaxed">
            Anyone who asks for a fee, tax or deposit to get your money back is another scammer. Police and banks never
            charge to recover money.
          </p>
        </div>
      </section>

      <Step n={3} id="step-chakshu" title="Report the scam number" Icon={ShieldCheck}>
        <p>Report the fraud call or message on Chakshu, on the Government&apos;s Sanchar Saathi website.</p>
        <a
          href="https://sancharsaathi.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="chakshu-link"
          className="btn btn-outline-blue font-semibold"
        >
          Open Sanchar Saathi (Chakshu)
          <ExternalLink size={20} />
        </a>
      </Step>

      <section aria-labelledby="help-trusted" className="space-y-3">
        <h2 id="help-trusted" className="text-2xl font-bold">
          Don&apos;t do this alone
        </h2>
        <TrustedContactCard />
      </section>

      <p className="surface-quiet flex gap-3 p-6 text-lg leading-relaxed text-slate-300">
        <Info size={22} className="mt-1 shrink-0 text-blue-300" />
        <span>
          Pehchaan gives guidance only. It does not file reports, contact your bank or connect to 1930 or any agency.
          The summary is made on this phone and is never sent anywhere.
        </span>
      </p>
    </div>
  );
}
