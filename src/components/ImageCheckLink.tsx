import Link from "next/link";
import { ArrowRight, Camera } from "./icons";

/** Entry point to the Image Trust Check. */
export function ImageCheckLink() {
  return (
    <Link
      href="/image-check"
      data-testid="image-check-link"
      className="group flex min-h-16 w-full items-center gap-4 rounded-[28px] border border-line bg-paper px-6 py-5 text-left shadow-[var(--shadow-soft)] transition-colors hover:bg-[#fbf8f2]"
    >
      <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-peach-50 text-peach-700">
        <Camera size={22} />
      </span>
      <span className="flex-1">
        <span className="block text-[21px] font-semibold text-olive">Got a suspicious picture?</span>
        <span className="mt-0.5 block text-[18px] text-olive-soft">Review a screenshot or payment image</span>
      </span>
      <ArrowRight size={22} className="shrink-0 text-sage-700 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
