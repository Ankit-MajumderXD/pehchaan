"use client";

import { useState } from "react";
import { TrustedContactCard } from "@/components/simple/TrustedContactCard";
import { EmergencyHelp } from "@/components/simple/EmergencyHelp";
import { ListenPanel } from "./ListenPanel";
import { MessageCheck } from "./MessageCheck";
import { CallNotice } from "./CallNotice";
import { FamilyCodeLink } from "@/components/FamilyCodeLink";
import { MessageSquare, Mic } from "@/components/icons";

type Tab = "listen" | "message";

const TABS: { id: Tab; label: string; Icon: typeof Mic }[] = [
  { id: "listen", label: "Listen to a call", Icon: Mic },
  { id: "message", label: "Check a message", Icon: MessageSquare },
];

export function CallCoach() {
  const [tab, setTab] = useState<Tab>("listen");

  return (
    <div className="mx-auto w-full max-w-2xl space-y-7 px-4 pb-12 sm:px-8">
      <section className="animate-rise pt-2">
        <p className="eyebrow">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_2px_rgb(52_211_153/0.7)]" />
          Works on this phone, nothing uploaded
        </p>
        <h1 className="mt-3 bg-gradient-to-b from-white to-slate-300 bg-clip-text text-4xl font-bold leading-tight tracking-tight text-transparent sm:text-5xl">
          Live Call Coach
        </h1>
        <p className="mt-4 text-[22px] leading-relaxed text-slate-300">
          A worrying call from “family”? Pehchaan listens for the tricks scammers use and tells you what to do.
        </p>
      </section>

      <div role="tablist" aria-label="How to check" className="segmented grid-cols-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            data-testid={`tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className="segment flex items-center justify-center gap-2 text-[18px] sm:text-[20px]"
          >
            <t.Icon size={20} className="hidden shrink-0 min-[400px]:block" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Both panels stay mounted so switching tabs does not lose what is on screen. */}
      <div role="tabpanel" id="panel-listen" aria-labelledby="tab-listen" hidden={tab !== "listen"}>
        <ListenPanel active={tab === "listen"} />
      </div>
      <div role="tabpanel" id="panel-message" aria-labelledby="tab-message" hidden={tab !== "message"}>
        <MessageCheck />
      </div>

      <FamilyCodeLink />

      <section aria-labelledby="trusted-title" className="space-y-3">
        <h2 id="trusted-title" className="text-2xl font-bold">
          Not sure? Talk to someone you trust
        </h2>
        <TrustedContactCard />
      </section>

      <EmergencyHelp />
      <CallNotice />
    </div>
  );
}
