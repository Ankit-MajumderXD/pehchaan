import Link from "next/link";
import { ArrowRight, Camera, Key, LifeBuoy, MessageSquare, Mic, Video } from "@/components/icons";

const FEATURES = [
  {
    href: "/call",
    title: "Protect my call",
    text: "Recognise suspicious conversation patterns before you act.",
    Icon: Mic,
    tint: "bg-sage-50 text-sage-700",
    testid: "feature-call",
  },
  {
    href: "/message-check",
    title: "Check a forwarded message",
    text: "Paste a WhatsApp message or link, or check a screenshot.",
    Icon: MessageSquare,
    tint: "bg-sage-50 text-sage-700",
    testid: "feature-message",
  },
  {
    href: "/media-check",
    title: "Check a video or recording",
    text: "Find scam tactics in what is said or shown. Not a deepfake detector.",
    Icon: Video,
    tint: "bg-sage-50 text-sage-700",
    testid: "feature-media",
  },
  {
    href: "/family",
    title: "Family Verification",
    text: "Use your private Family Code to verify identity.",
    Icon: Key,
    tint: "bg-sage-50 text-sage-700",
    testid: "feature-family",
  },
  {
    href: "/image-check",
    title: "Image Trust Check",
    text: "Review suspicious screenshots and images for warning signs.",
    Icon: Camera,
    tint: "bg-peach-50 text-peach-700",
    testid: "feature-image",
  },
  {
    href: "/help",
    title: "Emergency Support",
    text: "Know what to do if something goes wrong.",
    Icon: LifeBuoy,
    tint: "bg-peach-50 text-peach-700",
    testid: "feature-help",
  },
] as const;

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-6 pt-6">
      <p className="eyebrow">Protection</p>
      <h2 id="features-title" className="display mt-3 max-w-2xl text-balance text-[38px] sm:text-[46px]">
        Calm help for the moments that feel rushed.
      </h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ href, title, text, Icon, tint, testid }) => (
          <li key={href}>
            <Link
              href={href}
              data-testid={testid}
              className="group flex h-full min-h-16 flex-col rounded-[28px] border border-line bg-paper p-6 shadow-[var(--shadow-soft)] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] sm:p-7"
            >
              <span aria-hidden="true" className={`grid h-12 w-12 place-items-center rounded-full ${tint}`}>
                <Icon size={22} />
              </span>
              <span className="mt-5 text-[23px] font-semibold text-olive">{title}</span>
              <span className="mt-1.5 flex-1 text-[18px] leading-relaxed text-olive-soft">{text}</span>
              <span className="mt-5 inline-flex items-center gap-2 text-[17px] font-semibold text-sage-ink">
                Open
                <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
