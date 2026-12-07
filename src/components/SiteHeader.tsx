"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Logo } from "./Logo";
import { Home, Key, LifeBuoy, Menu, MessageSquare, Mic, Video, X } from "./icons";

export type Route = "/" | "/call" | "/family" | "/help" | "/image-check" | "/message-check" | "/media-check" | "/demo";

// short: the label on wide screens, where all links share one row. The phone menu shows the full label.
const NAV: { href: Route; label: string; short: string; testid: string; Icon: typeof Mic }[] = [
  { href: "/", label: "Home", short: "Home", testid: "nav-simple", Icon: Home },
  { href: "/call", label: "Call Protection", short: "Calls", testid: "nav-call", Icon: Mic },
  { href: "/message-check", label: "Message Check", short: "Messages", testid: "nav-message", Icon: MessageSquare },
  { href: "/media-check", label: "Media Check", short: "Media", testid: "nav-media", Icon: Video },
  { href: "/family", label: "Family Code", short: "Family Code", testid: "nav-family", Icon: Key },
  { href: "/help", label: "Emergency Help", short: "Emergency Help", testid: "nav-help", Icon: LifeBuoy },
];

/** Shared header: logo, inline links on wide screens, a large Menu button on phones. */
export function SiteHeader({ current }: { current: Route }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const testidFor = (href: Route, testid: string) => (href === "/" && current !== "/" ? "back-to-simple" : testid);

  return (
    <header className="relative z-30 mx-auto w-full max-w-5xl px-5 pb-4 pt-3 sm:px-8">
      <div className="flex items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map(({ href, short, label, testid }) => {
              const active = href === current;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    aria-label={short !== label ? label : undefined}
                    data-testid={testidFor(href, testid)}
                    className={`inline-flex min-h-12 items-center rounded-full px-3.5 text-[16px] font-medium transition-colors ${
                      active ? "bg-paper text-olive shadow-[var(--shadow-soft)]" : "text-olive-soft hover:bg-paper/60 hover:text-olive"
                    }`}
                  >
                    {href === "/help" && <span aria-hidden="true" className="mr-2 h-1.5 w-1.5 rounded-full bg-peach-400" />}
                    {short}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={menuId}
          data-testid="menu-toggle"
          className="inline-flex min-h-16 items-center gap-2 rounded-full bg-paper px-5 text-[18px] font-medium text-olive shadow-[var(--shadow-soft)] lg:hidden"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
          {open ? "Close" : "Menu"}
        </button>
      </div>

      <nav
        id={menuId}
        aria-label="Main"
        hidden={!open}
        className="absolute inset-x-4 top-full mt-1 rounded-[28px] bg-paper p-2 shadow-[var(--shadow-lift)] sm:inset-x-8 lg:hidden"
      >
        <ul className="grid gap-1">
          {NAV.map(({ href, label, testid, Icon }) => {
            const active = href === current;
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  data-testid={`m-${testidFor(href, testid)}`}
                  className={`flex min-h-16 items-center gap-4 rounded-[20px] px-4 text-[20px] font-medium ${
                    active ? "bg-sage-50 text-olive" : "text-olive hover:bg-cream"
                  }`}
                >
                  <span className={`grid h-10 w-10 place-items-center rounded-full ${href === "/help" ? "bg-peach-50 text-peach-700" : "bg-cream text-sage-700"}`}>
                    <Icon size={20} />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
