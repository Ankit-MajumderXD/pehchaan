import Link from "next/link";
import { ArrowRight, Key } from "./icons";

/** Entry point to the Family Code check from Simple mode and the Live Call Coach. */
export function FamilyCodeLink() {
  return (
    <Link
      href="/family?verify=1"
      data-testid="family-code-link"
      className="group flex min-h-16 w-full items-center gap-4 rounded-[28px] bg-sage-50 px-6 py-5 text-left transition-colors hover:bg-sage-100"
    >
      <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-paper text-sage-700">
        <Key size={22} />
      </span>
      <span className="flex-1">
        <span className="block text-[21px] font-semibold text-olive">Caller says they are family?</span>
        <span className="mt-0.5 block text-[18px] text-olive-soft">Check their Family Code</span>
      </span>
      <ArrowRight size={22} className="shrink-0 text-sage-700 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
