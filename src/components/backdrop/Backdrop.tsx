import type { CSSProperties, ReactNode } from "react";
import { MotionPause } from "./MotionPause";

// "The noise of digital deception": a decorative, illustrative backdrop.
// Nothing here is real: no calls are received, monitored or detected. Numbers are masked placeholders.
// Pure CSS animation (transform and opacity only), no images, no audio. Hidden from screen readers.

export type BackdropVariant = "home" | "call" | "family" | "help";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

export function Backdrop({ variant }: { variant: BackdropVariant }) {
  return (
    <div aria-hidden="true" data-testid="backdrop" data-variant={variant} className="bd-layer">
      {variant === "home" && <HomeNoise />}
      {variant === "call" && <CallSignal />}
      {variant === "family" && <FamilySync />}
      {variant === "help" && <HelpStill />}
      {variant !== "help" && <MotionPause />}
    </div>
  );
}

/* ----------------------------------------------------------------- home -- */

type FakeCall = {
  label: string;
  number: string;
  side: "left" | "right";
  /** Distance from that edge of the screen. */
  edge: string;
  y: string;
  /** Peak opacity. Lower = further away. */
  o: number;
  /** Scale. Smaller = further away. */
  s: number;
  /** Seconds per drift cycle. Slower = further away. */
  d: number;
  delay: number;
  warn?: boolean;
};

// Masked placeholders only: never a complete or real phone number.
// Desktop only: on phones the content fills the screen, and fragments behind it read as clutter.
const CALLS: readonly FakeCall[] = [
  { label: "Unknown caller", number: "+91 ••••• ••412", side: "left", edge: "1.5%", y: "18%", o: 0.6, s: 1, d: 22, delay: -3, warn: true },
  { label: "No caller ID", number: "+91 ••••• ••078", side: "right", edge: "1%", y: "30%", o: 0.45, s: 0.9, d: 28, delay: -11 },
  { label: "Private number", number: "••••• ••••• ••", side: "left", edge: "3%", y: "60%", o: 0.34, s: 0.82, d: 34, delay: -19 },
  { label: "Incoming call", number: "+91 ••••• ••903", side: "right", edge: "2.5%", y: "68%", o: 0.55, s: 1, d: 25, delay: -7, warn: true },
  { label: "Unknown caller", number: "+44 •••• ••••21", side: "left", edge: "0.5%", y: "86%", o: 0.26, s: 0.75, d: 38, delay: -25 },
];

function HomeNoise() {
  return (
    <div className="bd-mask-center absolute inset-0">
      <ScanLine />
      <Interference tops={["22%", "47%", "71%", "88%"]} />
      {CALLS.map((c, i) => (
        <CallCard key={i} call={c} />
      ))}
      <WaveStrip className="left-[2%] top-[40%] lg:left-[2%]" bars={14} tone="lime" />
      <WaveStrip className="right-[3%] top-[50%]" bars={12} tone="white" />
      <WaveStrip className="bottom-[6%] left-1/2 -translate-x-1/2 lg:hidden" bars={20} tone="lime" wide />
    </div>
  );
}

function CallCard({ call }: { call: FakeCall }) {
  const style: Vars = { [call.side]: call.edge, top: call.y, "--o": call.o, "--s": call.s, "--d": `${call.d}s`, "--delay": `${call.delay}s` };
  return (
    <div className={`bd-anim bd-float absolute hidden lg:block ${call.side === "right" ? "[transform-origin:right_top]" : ""}`} style={style}>
      <div className="relative flex w-[184px] items-center gap-2.5 rounded-2xl border border-white/10 bg-[#151515]/85 px-3 py-2.5 shadow-[0_12px_30px_-18px_black]">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 bg-[#242424] text-[13px] font-bold text-neutral-400">?</span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-[12px] font-semibold text-neutral-200">{call.label}</span>
          <span className="truncate font-mono text-[11px] text-neutral-500">{call.number}</span>
        </span>
        <span className="bd-anim bd-ring-dot ml-auto h-2 w-2 shrink-0 rounded-full bg-lime-400" />
        {call.warn && (
          <svg viewBox="0 0 16 16" className="bd-anim bd-warn absolute -right-1.5 -top-1.5 h-4 w-4">
            <path d="M8 1.5 15 14H1z" fill="#ef4444" />
            <path d="M8 6v3.5M8 11.6v.4" stroke="#080808" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <p className="mt-1.5 pl-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-neutral-500">Illustrative simulation</p>
    </div>
  );
}

/* ----------------------------------------------------------------- call -- */

function CallSignal() {
  return (
    <div className="bd-mask-center absolute inset-0">
      <ScanLine slow />
      <div className="absolute right-[6%] top-[14%] h-56 w-56 lg:right-[10%]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="bd-anim bd-ring absolute inset-0 rounded-full border border-lime-400/40" style={{ animationDelay: `${i * -2}s` }} />
        ))}
        <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lime-400/60" />
      </div>
      <WaveStrip className="bottom-[8%] left-1/2 -translate-x-1/2" bars={32} tone="lime" wide />
      <Interference tops={["30%", "66%"]} />
    </div>
  );
}

/* --------------------------------------------------------------- family -- */

/** A smooth wave path, two periods wider than the view, so sliding it by half loops seamlessly. */
function wavePath(width: number, period: number, amp: number, mid: number): string {
  let d = `M0,${mid} Q${period / 4},${mid - amp} ${period / 2},${mid}`;
  for (let x = period; x <= width; x += period / 2) d += ` T${x},${mid}`;
  return d;
}
const FAMILY_WAVE = wavePath(2880, 240, 26, 60);

function FamilySync() {
  return (
    <div className="bd-mask-center absolute inset-0">
      {/* Two identity signals drifting at slightly different speeds: they fall in and out of step. */}
      <div className="absolute inset-x-0 top-[28%] h-[120px] overflow-hidden opacity-70 lg:top-[15%]">
        <svg viewBox="0 0 2880 120" preserveAspectRatio="none" className="bd-anim bd-slide absolute left-0 top-0 h-full w-[200%]" style={{ "--d": "26s" } as Vars}>
          <path d={FAMILY_WAVE} fill="none" stroke="#c6ff00" strokeOpacity="0.45" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        <svg viewBox="0 0 2880 120" preserveAspectRatio="none" className="bd-anim bd-slide absolute left-0 top-0 h-full w-[200%]" style={{ "--d": "34s" } as Vars}>
          <path d={FAMILY_WAVE} fill="none" stroke="#f5f5f5" strokeOpacity="0.28" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <SyncNode className="left-[6%] top-[calc(28%+52px)] lg:top-[calc(15%+52px)]" />
      <SyncNode className="right-[6%] top-[calc(28%+52px)] lg:top-[calc(15%+52px)]" />
    </div>
  );
}

function SyncNode({ className }: { className: string }) {
  return (
    <span className={`absolute h-4 w-4 ${className}`}>
      <span className="bd-anim bd-ring absolute -inset-3 rounded-full border border-lime-400/40" style={{ "--d": "4s" } as Vars} />
      <span className="absolute inset-0 rounded-full border border-lime-400/70 bg-lime-400/30" />
    </span>
  );
}

/* ----------------------------------------------------------------- help -- */

/** Still and quiet, so attention stays on the emergency actions. */
function HelpStill() {
  return (
    <div className="absolute inset-0">
      <div className="absolute inset-x-0 top-0 h-[40vh] bg-[radial-gradient(60%_100%_at_50%_0%,rgb(198_255_0/0.04),transparent_70%)]" />
      <div className="absolute inset-x-0 top-[34%] h-px bg-white/[0.04]" />
      <div className="absolute inset-x-0 top-[68%] h-px bg-white/[0.03]" />
    </div>
  );
}

/* --------------------------------------------------------------- shared -- */

function ScanLine({ slow = false }: { slow?: boolean }) {
  return (
    <div
      className="bd-anim bd-scan absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-transparent via-lime-400/[0.05] to-transparent"
      style={{ "--d": slow ? "14s" : "9s" } as Vars}
    />
  );
}

function Interference({ tops }: { tops: readonly string[] }) {
  return (
    <>
      {tops.map((top, i) => (
        <div
          key={top}
          className="bd-anim bd-flicker absolute inset-x-0 h-px bg-white/25"
          style={{ top, "--d": `${7 + i * 3}s`, animationDelay: `${i * -2.3}s` } as Vars}
        />
      ))}
    </>
  );
}

const BAR_HEIGHTS = [30, 55, 80, 45, 95, 60, 75, 40, 88, 50, 70, 35, 65, 90, 42, 78];

function WaveStrip({ className, bars, tone, wide = false }: { className: string; bars: number; tone: "lime" | "white"; wide?: boolean }): ReactNode {
  const color = tone === "lime" ? "bg-lime-400/45" : "bg-white/25";
  return (
    <div className={`absolute flex h-12 items-center ${wide ? "gap-1.5" : "gap-1"} ${className}`}>
      {Array.from({ length: bars }, (_, i) => (
        <span
          key={i}
          className={`bd-anim bd-bar w-[3px] rounded-full ${color}`}
          style={{ height: `${BAR_HEIGHTS[i % BAR_HEIGHTS.length]}%`, "--d": `${0.9 + (i % 5) * 0.22}s`, animationDelay: `${(i % 7) * -0.17}s` } as Vars}
        />
      ))}
    </div>
  );
}
