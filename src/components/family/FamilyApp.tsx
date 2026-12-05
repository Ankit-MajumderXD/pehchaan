"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { joinPayloadFromHash } from "@/lib/family/pairing";
import { addMember, familyView, removeMember, type FamilyData } from "@/lib/family/storage";
import { TrustedContactCard } from "@/components/simple/TrustedContactCard";
import { EmergencyHelp } from "@/components/simple/EmergencyHelp";
import { useFamily } from "./useFamily";
import { clearLocationHash, useLocationHash, useLocationSearch } from "./useLocationParts";
import { SetupFamily } from "./SetupFamily";
import { JoinFamily } from "./JoinFamily";
import { MyCode } from "./MyCode";
import { VerifyCaller } from "./VerifyCaller";
import { FamilySettings } from "./FamilySettings";
import { card, dangerButton } from "./ui";
import { AlertTriangle, Clock, Info, Key, Lock, ShieldCheck, Users } from "@/components/icons";

type Tab = "mycode" | "verify" | "family";

const TABS: { id: Tab; label: string; Icon: typeof Key }[] = [
  { id: "verify", label: "Check a caller", Icon: ShieldCheck },
  { id: "mycode", label: "My code", Icon: Key },
  { id: "family", label: "My family", Icon: Users },
];

const noopSubscribe = () => () => {};
/** Web Crypto needs a secure (https) page. */
const hasWebCrypto = () => typeof crypto !== "undefined" && typeof crypto.subtle?.sign === "function";

/** heroArt: optional decorative artwork above the title (rendered on the server when available). */
export function FamilyApp({ heroArt }: { heroArt?: ReactNode }) {
  const { state, save, reset } = useFamily();
  const hash = useLocationHash();
  const search = useLocationSearch();
  const cryptoOk = useSyncExternalStore(noopSubscribe, hasWebCrypto, () => true);
  const [pastedPayload, setPastedPayload] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);

  const payload = pastedPayload ?? joinPayloadFromHash(hash);
  const activeTab: Tab = tab ?? (new URLSearchParams(search).get("verify") === "1" ? "verify" : "mycode");

  function finishJoin() {
    if (joinPayloadFromHash(window.location.hash) !== null) clearLocationHash();
    setPastedPayload(null);
  }

  function handleSave(data: FamilyData): boolean {
    const ok = save(data);
    if (ok) {
      finishJoin();
      setTab("mycode");
    }
    return ok;
  }

  let body: React.ReactNode;

  if (!cryptoOk) {
    body = (
      <p role="alert" className="notice-amber p-6 text-[22px]">
        This browser cannot make family codes here. Open Pehchaan from its secure (https) address, in an up-to-date
        browser such as Chrome.
      </p>
    );
  } else if (state.status === "loading") {
    body = <div className="min-h-64" aria-busy="true" />;
  } else if (state.status === "unavailable") {
    body = (
      <p role="alert" data-testid="family-unavailable" className="notice-amber p-6 text-[22px]">
        This browser is not letting Pehchaan save anything on this phone (for example, in private mode). Family
        codes need to be saved on the phone. Try a normal browser window.
      </p>
    );
  } else if (payload !== null) {
    body = (
      <JoinFamily
        payload={payload}
        existingFamilyName={state.status === "ok" ? state.data.familyName : null}
        onJoin={handleSave}
        onCancel={finishJoin}
      />
    );
  } else if (state.status === "damaged") {
    body = (
      <section role="alert" data-testid="family-damaged" className={card}>
        <h2 className="flex items-center gap-3 text-2xl font-bold">
          <AlertTriangle size={26} className="shrink-0 text-amber-300" />
          Your saved family details cannot be read
        </h2>
        <p className="mt-2 text-[22px] leading-relaxed text-neutral-300">
          They may have been damaged. Clear them and join your family again with a new family link.
        </p>
        <button type="button" onClick={reset} data-testid="clear-damaged" className={`${dangerButton} mt-5`}>
          Clear and set up again
        </button>
      </section>
    );
  } else {
    const data = state.status === "ok" ? state.data : null;
    body = (
      <>
        <div role="tablist" aria-label="Pehchaan Code" className="segmented grid-cols-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`ftab-${t.id}`}
              aria-selected={activeTab === t.id}
              aria-controls={`fpanel-${t.id}`}
              data-testid={`ftab-${t.id}`}
              onClick={() => setTab(t.id)}
              className="segment flex flex-col items-center justify-center gap-1 text-[15px] min-[400px]:text-[16px] sm:flex-row sm:gap-2 sm:text-[19px]"
            >
              <t.Icon size={20} className="shrink-0" />
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`fpanel-${activeTab}`} aria-labelledby={`ftab-${activeTab}`} key={activeTab} className="animate-rise">
          {activeTab === "verify" ? (
            <VerifyCaller
              key={data ? "family" : "none"}
              secret={data?.secret ?? null}
              members={data?.members ?? []}
              onAddMember={(name) => {
                if (!data) return "Set up your family first.";
                const r = addMember(data, name);
                if (!r.ok) return r.error;
                return save(r.data) ? null : "This browser could not save. Please check your settings.";
              }}
            />
          ) : !data ? (
            <SetupFamily onCreate={handleSave} onJoinPayload={setPastedPayload} />
          ) : activeTab === "mycode" ? (
            <MyCode secret={data.secret} me={data.me} />
          ) : (
            <FamilySettings
              view={familyView(data)}
              secret={data.secret}
              onRemoveMember={(id) => save(removeMember(data, id))}
              onReset={() => {
                reset();
                setTab("mycode");
              }}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-7 px-4 pb-12 sm:px-8">
      <section className="animate-rise pt-2">
        {heroArt}
        <p className="eyebrow">
          <Lock size={15} />
          Private to your family
        </p>
        <h1 className="mt-3 bg-gradient-to-b from-white to-neutral-300 bg-clip-text text-4xl font-bold leading-tight tracking-tight text-transparent sm:text-5xl">
          Pehchaan Code
        </h1>
        <p className="mt-4 text-[22px] leading-relaxed text-neutral-300">
          A voice can be copied. Your family&apos;s secret code cannot. Ask a caller for their code before you do
          anything.
        </p>
      </section>

      {body}

      <section aria-labelledby="family-trusted" className="space-y-3">
        <h2 id="family-trusted" className="text-2xl font-bold">
          Not sure? Talk to someone you trust
        </h2>
        <TrustedContactCard />
      </section>
      <EmergencyHelp />

      <section aria-labelledby="family-notes" className="surface-quiet p-6 sm:p-7">
        <h2 id="family-notes" className="flex items-center gap-3 text-2xl font-bold">
          <Info size={24} className="text-lime-300" />
          Good to know
        </h2>
        <ul className="mt-5 space-y-4 text-lg leading-relaxed text-neutral-300 [&>li]:flex [&>li]:gap-3">
          <li>
            <ShieldCheck size={22} className="mt-1 shrink-0 text-lime-300" />
            A matching code shows the caller has your family&apos;s code. It does not make a request for money safe.
            Still check before you pay.
          </li>
          <li>
            <Key size={22} className="mt-1 shrink-0 text-lime-300" />
            Each phone makes its own code. Pehchaan never shows another person&apos;s code.
          </li>
          <li>
            <Lock size={22} className="mt-1 shrink-0 text-lime-300" />
            Your family details stay on this phone only. Nothing is sent to a server. Pehchaan will never ask for your
            OTP, PIN or passwords.
          </li>
          <li>
            <Clock size={22} className="mt-1 shrink-0 text-lime-300" />
            Codes depend on each phone&apos;s clock. Keep the date and time set to automatic.
          </li>
        </ul>
      </section>
    </div>
  );
}
