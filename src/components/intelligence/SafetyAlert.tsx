import type { SafetyAlert as Alert } from "@/lib/intelligence/timeline";
import { AlertTriangle, Info, ShieldCheck } from "@/components/icons";

const STYLE = {
  calm: { box: "bg-sage-50", icon: "text-sage-700", Icon: ShieldCheck },
  warning: { box: "bg-peach-50", icon: "text-peach-700", Icon: Info },
  critical: { box: "bg-terra-50", icon: "text-terra-ink", Icon: AlertTriangle },
} as const;

/** A small, calm notification. No flashing or movement: it fades in once. */
export function SafetyAlert({ alert }: { alert: Alert }) {
  const s = STYLE[alert.tone];
  return (
    <div role="status" aria-live="polite" data-testid="safety-alert" data-tone={alert.tone} className={`animate-fade flex items-start gap-3 rounded-[22px] p-4 sm:p-5 ${s.box}`}>
      <s.Icon size={22} className={`mt-0.5 shrink-0 ${s.icon}`} />
      <div>
        <p className={`text-[18px] font-semibold ${alert.tone === "critical" ? "text-terra-ink" : alert.tone === "warning" ? "text-peach-700" : "text-sage-ink"}`}>
          {alert.title}
        </p>
        <p className="mt-0.5 text-[18px] leading-snug text-olive">{alert.message}</p>
      </div>
    </div>
  );
}
