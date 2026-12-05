"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { pairingLink } from "@/lib/family/pairing";
import type { FamilyView } from "@/lib/family/storage";
import { card, dangerButton, primaryButton, secondaryButton } from "./ui";
import { AlertTriangle, Copy, QrCode, Users } from "@/components/icons";

type Props = {
  view: FamilyView;
  secret: string;
  onRemoveMember: (id: string) => void;
  onReset: () => void;
};

/** Add another phone, manage the list of family members, or remove the family from this phone. */
export function FamilySettings({ view, secret, onRemoveMember, onReset }: Props) {
  return (
    <div className="space-y-6">
      <section className={`${card} bg-gradient-to-br from-blue-500/[0.08] to-violet-500/[0.06]`}>
        <p className="eyebrow">
          <Users size={15} />
          Family
        </p>
        <p data-testid="family-title" className="mt-2 text-3xl font-bold tracking-tight">
          {view.familyName}
        </p>
        <p className="mt-2 text-[20px] text-slate-300">
          This phone belongs to <strong className="text-white">{view.me.name}</strong>.
        </p>
      </section>
      <AddPhone familyName={view.familyName} secret={secret} />
      <MemberList view={view} onRemove={onRemoveMember} />
      <ResetFamily onReset={onReset} />
    </div>
  );
}

function AddPhone({ familyName, secret }: { familyName: string; secret: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // The link and QR code contain the family key. They are made only when asked, and the link text is never shown.
  const link = () => pairingLink(window.location.origin, { familyName, secret });

  async function showQr() {
    try {
      setQr(await QRCode.toDataURL(link(), { margin: 2, width: 320, errorCorrectionLevel: "M" }));
    } catch {
      setStatus("Could not make the QR code. Use “Copy family link” instead.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link());
      setStatus("Family link copied. Send it only to a family member, privately.");
    } catch {
      setStatus("This browser could not copy. Use the QR code instead.");
    }
  }

  return (
    <section aria-labelledby="add-phone-title" className={card}>
      <h2 id="add-phone-title" className="flex items-center gap-3 text-2xl font-bold">
        <span className="icon-tile">
          <QrCode size={22} />
        </span>
        Add a family member&apos;s phone
      </h2>
      <p className="mt-2 text-[20px] leading-relaxed text-slate-300">
        Best done in person: they scan the QR code with their phone camera.
      </p>
      <p className="notice-amber mt-4 flex gap-3 p-4 text-lg">
        <AlertTriangle size={22} className="mt-0.5 shrink-0 text-amber-300" />
        Anyone with this QR code or link can make your family&apos;s codes. Share it only with family.
      </p>
      {qr ? (
        <div className="mt-5 space-y-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
          <img
            src={qr}
            alt={`QR code to join ${familyName}`}
            data-testid="pairing-qr"
            width={320}
            height={320}
            className="mx-auto w-full max-w-[300px] rounded-3xl bg-white p-2 shadow-[0_0_0_6px_rgb(59_130_246/0.18),0_20px_60px_-20px_rgb(59_130_246/0.7)]"
          />
          <button type="button" onClick={() => setQr(null)} className={secondaryButton}>
            Hide QR code
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => void showQr()} data-testid="show-qr" className={`${primaryButton} mt-5`}>
          <QrCode size={26} />
          Show family QR code
        </button>
      )}
      <button type="button" onClick={() => void copy()} data-testid="copy-link" className={`${secondaryButton} mt-3`}>
        <Copy size={22} />
        Copy family link
      </button>
      {status && (
        <p role="status" className="mt-3 text-lg font-semibold text-blue-200">
          {status}
        </p>
      )}
    </section>
  );
}

function MemberList({ view, onRemove }: { view: FamilyView; onRemove: (id: string) => void }) {
  if (view.members.length === 0) return null;
  return (
    <section aria-labelledby="members-title" className={card}>
      <h2 id="members-title" className="text-2xl font-bold">
        Family members you can check
      </h2>
      <ul className="mt-4 space-y-3">
        {view.members.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/[0.02] pl-4">
            <span className="flex items-center gap-3 text-[22px] font-semibold">
              <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-full bg-blue-500/20 text-base font-bold text-blue-200">
                {m.name.slice(0, 1).toUpperCase()}
              </span>
              {m.name}
            </span>
            <button
              type="button"
              onClick={() => onRemove(m.id)}
              aria-label={`Remove ${m.name}`}
              className="min-h-16 rounded-2xl px-4 text-lg font-semibold text-slate-400 underline underline-offset-4 hover:text-red-200"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ResetFamily({ onReset }: { onReset: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-labelledby="reset-title" className="rounded-[28px] border border-red-400/30 bg-red-500/[0.04] p-6 sm:p-7">
      <h2 id="reset-title" className="text-2xl font-bold">
        Remove family from this phone
      </h2>
      {confirming ? (
        <div className="mt-4 space-y-3" data-testid="reset-confirm">
          <p className="text-[22px] leading-relaxed text-slate-200">
            Are you sure? This phone will stop making and checking codes. To come back, you will need a new family link.
          </p>
          <button type="button" onClick={onReset} data-testid="reset-yes" className={dangerButton}>
            Yes, remove it
          </button>
          <button type="button" onClick={() => setConfirming(false)} data-testid="reset-no" className={secondaryButton}>
            No, keep it
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} data-testid="reset-family" className={`${secondaryButton} mt-4`}>
          Remove family…
        </button>
      )}
    </section>
  );
}
