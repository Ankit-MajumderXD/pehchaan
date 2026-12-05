// Decorative voice waveform for the call console. Colour follows the state; motion only while audio is flowing.

export type WaveTone = "idle" | "live" | "sim" | "danger";

const HEIGHTS = [28, 46, 64, 38, 82, 56, 92, 44, 70, 100, 62, 86, 48, 74, 96, 58, 80, 40, 68, 52, 88, 36, 60, 30];

const TONE: Record<WaveTone, string> = {
  idle: "bg-neutral-500/40",
  live: "bg-lime-400",
  sim: "bg-gradient-to-t from-lime-600 to-lime-300",
  danger: "bg-gradient-to-t from-red-600 to-orange-300",
};

export function Waveform({ tone, active }: { tone: WaveTone; active: boolean }) {
  return (
    <div
      aria-hidden="true"
      data-testid="waveform"
      data-tone={tone}
      className="relative flex h-16 items-center justify-center gap-[3px] overflow-hidden rounded-2xl border border-line bg-ink-0/60 px-4 sm:gap-1"
    >
      <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white/5" />
      {HEIGHTS.map((h, i) => (
        <span
          key={i}
          className={`w-[5px] rounded-full transition-colors duration-500 sm:w-1.5 ${TONE[tone]} ${active ? "motion-safe:animate-live-bar" : ""}`}
          style={{
            height: `${active ? h : Math.max(14, h * 0.35)}%`,
            animationDelay: `${(i % 6) * 120}ms`,
            animationDuration: `${900 + (i % 4) * 180}ms`,
            transformOrigin: "center",
          }}
        />
      ))}
    </div>
  );
}
