"use client";

import { useState } from "react";
import { TrustedContactCard } from "@/components/simple/TrustedContactCard";
import { EmergencyHelp } from "@/components/simple/EmergencyHelp";
import { FamilyCodeLink } from "@/components/FamilyCodeLink";
import { LogoMark } from "@/components/Logo";
import { ListenPanel } from "./ListenPanel";
import { MessageCheck } from "./MessageCheck";
import { CallNotice } from "./CallNotice";

type View = "listen" | "message";

export function CallCoach() {
  const [view, setView] = useState<View>("listen");

  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-16 sm:px-8">
      <p className="eyebrow animate-rise flex justify-center pt-2">
        <LogoMark className="h-6 w-6" />
        Pehchaan Call Coach
      </p>

      {/* Both views stay mounted, so switching does not lose what is on screen. */}
      <div className="mt-5" hidden={view !== "listen"}>
        <ListenPanel active={view === "listen"} onPasteInstead={() => setView("message")} />
      </div>
      <div className="mt-6" hidden={view !== "message"}>
        <MessageCheck onBack={() => setView("listen")} />
      </div>

      <div className="mt-10 space-y-6">
        <FamilyCodeLink />
        <section aria-labelledby="trusted-title" className="space-y-3">
          <h2 id="trusted-title" className="text-[22px] font-semibold">
            Not sure? Talk to someone you trust
          </h2>
          <TrustedContactCard />
        </section>
        <EmergencyHelp />
        <CallNotice />
      </div>
    </div>
  );
}
