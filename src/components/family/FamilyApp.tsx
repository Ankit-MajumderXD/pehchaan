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
  { id: "mycode", label: "My code", Icon: Key },
  { id: "verify", label: "Check a caller", Icon: ShieldCheck },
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
      <p role="alert" className="notice-warm p-6 text-[21px]">
        This browser cannot make family codes here. Open Pehchaan from its secure (https) address, in an up-to-date
        browser such as Chrome.
      </p>
    );
  } else if (state.status === "loading") {
    body = <div className="min-h-64" aria-busy="true" />;
  } else if (state.status === "unavailable") {
    body = (
      <p role="alert" data-testid="family-unavailable" className="notice-warm p-6 text-[21px]">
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
        <h2 className="flex items-center gap-3 text-[23px] font-semibold">
          <AlertTriangle size={24} className="shrink-0 text-peach-700" />
          Your saved family details cannot be read
        </h2>
        <p className="mt-2 text-[20px] leading-relaxed text-olive-soft">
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
        <div role="tablist" aria-label="Family Code" className="segmented grid-cols-3 rounded-[28px] sm:rounded-full">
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
              className="segment flex flex-col items-center justify-center gap-1 rounded-[22px] text-[15px] min-[400px]:text-[16px] sm:flex-row sm:gap-2 sm:rounded-full sm:text-[18px]"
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

  const paired = state.status === "ok" ? state.data : null;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 px-5 pb-12 sm:px-8">
      <section className="animate-rise pt-2 text-center">
        {heroArt}
        <p className="eyebrow justify-center">
          <Lock size={14} />
          Private to your family
        </p>
        <h1 className="display mt-4 text-balance text-[44px] sm:text-[58px]">Your family&apos;s secret signal.</h1>
        <p className="mx-auto mt-3 max-w-lg text-balance text-[21px] leading-snug text-olive-soft">
          Verify that a request is really coming from someone you trust.
        </p>
        {state.status !== "loading" && (
          <p
            data-testid="pairing-status"
            className="mt-5 inline-flex items-center gap-2.5 rounded-2xl bg-paper px-4 py-2.5 text-left text-[16px] leading-snug text-olive shadow-[var(--shadow-soft)]"
          >
            <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${paired ? "bg-moss" : "bg-peach-400"}`} />
            {paired
              ? `Paired as ${paired.me.name} in “${paired.familyName}”`
              : "Not paired yet. Set up or join your family below."}
          </p>
        )}
      </section>

      {body}

      <section aria-labelledby="family-trusted" className="space-y-3">
        <h2 id="family-trusted" className="text-[22px] font-semibold">
          Not sure? Talk to someone you trust
        </h2>
        <TrustedContactCard />
      </section>
      <EmergencyHelp />

      <section aria-labelledby="family-notes" className="surface-quiet p-6 sm:p-7">
        <h2 id="family-notes" className="flex items-center gap-3 text-[22px] font-semibold">
          <Info size={22} className="text-sage-700" />
          Good to know
        </h2>
        <ul className="mt-4 space-y-4 text-[18px] leading-relaxed text-olive-soft [&>li]:flex [&>li]:gap-3">
          <li>
            <ShieldCheck size={20} className="mt-1 shrink-0 text-sage-700" />
            A matching code shows the caller has your Family Code. It does not prove that a request for money is genuine.
            Still check before you pay.
          </li>
          <li>
            <Key size={20} className="mt-1 shrink-0 text-sage-700" />
            Each phone makes its own code. Pehchaan never shows another person&apos;s code, and never shows the family
            secret.
          </li>
          <li>
            <Lock size={20} className="mt-1 shrink-0 text-sage-700" />
            Your family details stay on this phone only. Nothing is sent to a server. Pehchaan will never ask for your
            OTP, PIN or passwords.
          </li>
          <li>
            <Clock size={20} className="mt-1 shrink-0 text-sage-700" />
            Codes depend on each phone&apos;s clock. Keep the date and time set to automatic.
          </li>
        </ul>
      </section>
    </div>
  );
}
