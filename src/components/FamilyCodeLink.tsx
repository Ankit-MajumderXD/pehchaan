import Link from "next/link";
import { ArrowRight, Key } from "./icons";

/** Entry point to Pehchaan Code from Simple mode and the Live Call Coach. */
export function FamilyCodeLink() {
  return (
    <Link
      href="/family?verify=1"
      data-testid="family-code-link"
      className="group flex min-h-16 w-full items-center gap-4 rounded-[28px] border border-emerald-400/35 bg-gradient-to-r from-emerald-400/[0.12] to-teal-400/[0.04] px-6 py-5 text-left shadow-[0_20px_50px_-35px_rgb(16_185_129/0.8)] transition hover:border-emerald-300/60 hover:from-emerald-400/[0.18]"
    >
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-emerald-300/40 bg-emerald-400/15 text-emerald-200">
        <Key size={22} />
      </span>
      <span className="flex-1">
        <span className="block text-[22px] font-bold text-emerald-100">Caller says they are family?</span>
        <span className="mt-1 block text-lg text-slate-300">Check their Pehchaan code</span>
      </span>
      <ArrowRight size={24} className="shrink-0 text-emerald-300 transition group-hover:translate-x-1" />
    </Link>
  );
}
