// What to do after a scam. Link-outs only: Pehchaan does not submit reports or connect to banks, 1930 or any agency.

import type { ReactNode } from "react";
import { TrustedContactCard } from "@/components/simple/TrustedContactCard";
import { AlertTriangle, Building, Camera, ExternalLink, Info, MessageSquare, Phone, ShieldCheck } from "@/components/icons";
import { IncidentForm } from "./IncidentForm";

function Step({ n, title, id, children }: { n: number; title: string; id: string; children: ReactNode }) {
  return (
    <li aria-labelledby={id} className="surface p-6 sm:p-7">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sage-50 font-serif text-[24px] text-sage-ink">
          {n}
        </span>
        <h2 id={id} className="pt-1.5 text-[23px] font-semibold leading-tight">
          <span className="sr-only">Step {n}: </span>
          {title}
        </h2>
      </div>
      <div className="mt-3 space-y-3 text-[20px] leading-relaxed text-olive-soft sm:pl-[3.75rem]">{children}</div>
    </li>
  );
}

export function HelpGuide() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-5 pb-12 sm:px-8">
      <section className="animate-rise pt-2 text-center">
        <p className="eyebrow justify-center">Emergency help</p>
        <h1 className="display mt-4 text-balance text-[42px] sm:text-[56px]">
          It&apos;s okay. Let&apos;s take this one step at a time.
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-balance text-[20px] leading-relaxed text-olive-soft">
          If money has left your account, the first hour matters most. Reporting quickly gives the best chance of stopping it.
        </p>
      </section>

      <section aria-label="Get help now" className="surface-sage p-5 sm:p-7">
        <a href="tel:1930" data-testid="call-1930" className="btn btn-primary min-h-20 text-[26px]">
          <Phone size={28} />
          Call 1930 now
        </a>
        <p className="mt-3 text-center text-[17px] text-olive-soft">National cyber fraud helpline. Free, 24 hours.</p>
        <a
          href="https://cybercrime.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="cybercrime-link"
          className="btn btn-secondary mt-4"
        >
          Report at cybercrime.gov.in
          <ExternalLink size={19} />
        </a>
      </section>

      <ol className="space-y-4" aria-label="Steps to take now">
        <Step n={1} id="step-stop" title="Stop talking to the suspected scammer">
          <p>Hang up. Do not reply to their calls or messages, even if they call again or sound upset.</p>
        </Step>

        <Step n={2} id="step-no-more" title="Do not send more money or share OTPs">
          <p>Never share an OTP, PIN or password, and do not install any app they ask for. Anyone asking for more is part of the scam.</p>
        </Step>

        <Step n={3} id="step-bank" title="Contact your bank through its official channel">
          <p>
            Use the number on the back of your card, in your bank&apos;s official app, or on its official website. Ask them to
            block the transaction and freeze your account or card.
          </p>
          <p className="flex gap-2 text-[17px]">
            <Info size={18} className="mt-1 shrink-0 text-sage-700" />
            Never use a bank number sent by the caller or found in a message.
          </p>
        </Step>

        <Step n={4} id="step-1930" title="Report financial cyber fraud on 1930">
          <p>Call the national helpline as soon as you can. Have the amount, time and transaction reference ready.</p>
          <a href="tel:1930" data-testid="step-call-1930" className="btn btn-soft">
            <Phone size={20} />
            Call 1930
          </a>
        </Step>

        <Step n={5} id="step-portal" title="Report it online at cybercrime.gov.in">
          <p>The National Cyber Crime Reporting Portal lets you file a complaint and track it.</p>
          <a href="https://cybercrime.gov.in/" target="_blank" rel="noopener noreferrer" className="btn btn-soft">
            Open cybercrime.gov.in
            <ExternalLink size={19} />
          </a>
        </Step>

        <Step n={6} id="step-evidence" title="Keep the evidence">
          <ul className="space-y-3 [&>li]:flex [&>li]:gap-3">
            <li>
              <Camera size={20} className="mt-1.5 shrink-0 text-sage-700" />
              Take screenshots of the payment, the chat and the caller&apos;s number.
            </li>
            <li>
              <MessageSquare size={20} className="mt-1.5 shrink-0 text-sage-700" />
              Keep SMS, WhatsApp messages and call history. Do not delete them.
            </li>
            <li>
              <Building size={20} className="mt-1.5 shrink-0 text-sage-700" />
              Save bank statements, payment receipts and transaction references.
            </li>
          </ul>
        </Step>
      </ol>

      <IncidentForm />

      <section aria-labelledby="fake-recovery" data-testid="fake-recovery-warning" className="notice-warm flex gap-4 p-6 sm:p-7">
        <AlertTriangle size={26} className="mt-0.5 shrink-0 text-peach-700" />
        <div>
          <h2 id="fake-recovery" className="text-[22px] font-semibold text-peach-700">
            Beware of fake “recovery agents”
          </h2>
          <p className="mt-2 text-[19px] leading-relaxed text-olive">
            Anyone who asks for a fee, tax or deposit to get your money back is another scammer. Police and banks never charge
            to recover money.
          </p>
        </div>
      </section>

      <section aria-labelledby="chakshu-title" className="surface p-6 sm:p-7">
        <h2 id="chakshu-title" className="flex items-center gap-3 text-[22px] font-semibold">
          <span className="icon-tile">
            <ShieldCheck size={20} />
          </span>
          Report the scam number
        </h2>
        <p className="mt-3 text-[19px] leading-relaxed text-olive-soft">
          Report the fraud call or message on Chakshu, on the Government&apos;s Sanchar Saathi website.
        </p>
        <a
          href="https://sancharsaathi.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="chakshu-link"
          className="btn btn-soft mt-4"
        >
          Open Sanchar Saathi (Chakshu)
          <ExternalLink size={19} />
        </a>
      </section>

      <section aria-labelledby="help-trusted" className="space-y-3">
        <h2 id="help-trusted" className="text-[22px] font-semibold">
          You don&apos;t have to do this alone
        </h2>
        <TrustedContactCard />
      </section>

      <p className="surface-quiet flex gap-3 p-6 text-[17px] leading-relaxed text-olive-soft">
        <Info size={20} className="mt-1 shrink-0 text-sage-700" />
        <span>
          Pehchaan is an independent safety assistant, not an official government service. It gives guidance only: it does
          not file reports, send emails, contact your bank or connect to 1930 or any agency. The summary and email draft
          are made on this phone and are never sent anywhere by Pehchaan.
        </span>
      </p>
    </div>
  );
}
