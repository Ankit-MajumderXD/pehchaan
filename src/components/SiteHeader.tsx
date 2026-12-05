import Link from "next/link";
import { Logo } from "./Logo";
import { Key, LifeBuoy, Mic, ShieldCheck } from "./icons";

export type Route = "/" | "/call" | "/family" | "/help";

const NAV: { href: Route; label: string; testid: string; Icon: typeof Mic }[] = [
  { href: "/", label: "Simple mode", testid: "nav-simple", Icon: ShieldCheck },
  { href: "/call", label: "Call coach", testid: "nav-call", Icon: Mic },
  { href: "/family", label: "Family code", testid: "nav-family", Icon: Key },
  { href: "/help", label: "Lost money?", testid: "nav-help", Icon: LifeBuoy },
];

/** Shared header: logo plus big links to the four pages. One row on mobile, inline on desktop. */
export function SiteHeader({ current }: { current: Route }) {
  return (
    <header className="mx-auto w-full max-w-5xl px-4 pb-5 pt-3 sm:px-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Logo />
        <nav aria-label="Main">
          <ul className="grid grid-cols-4 gap-1.5 rounded-[22px] border border-line bg-ink-1/70 p-1.5 shadow-[0_10px_30px_-20px_black] backdrop-blur md:flex">
            {NAV.map(({ href, label, testid, Icon }) => {
              const active = href === current;
              const help = href === "/help";
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    data-testid={href === "/" && !active ? "back-to-simple" : testid}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 text-center text-[13px] font-semibold leading-tight transition min-[400px]:text-[14px] md:flex-row md:gap-2 md:px-4 md:text-[16px] ${
                      active
                        ? "bg-gradient-to-b from-blue-500/30 to-indigo-500/20 text-white shadow-[inset_0_0_0_1px_rgb(96_165_250/0.45)]"
                        : help
                          ? "text-red-200 hover:bg-red-500/10"
                          : "text-slate-300 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Icon size={20} className={active ? "text-blue-300" : help ? "text-red-300" : "text-slate-400"} />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
