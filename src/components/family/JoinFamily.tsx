"use client";

import { useId, useState, type FormEvent } from "react";
import { MEMBER_NAME_MAX, parsePairing } from "@/lib/family/pairing";
import { createFamily, type FamilyData } from "@/lib/family/storage";
import { card, errorText, input, label, primaryButton, secondaryButton } from "./ui";

type Props = {
  payload: string;
  /** The family already on this phone, if any: joining replaces it. */
  existingFamilyName: string | null;
  onJoin: (data: FamilyData) => boolean;
  onCancel: () => void;
};

/** Opened from a pairing link or QR code. The family key is never shown. */
export function JoinFamily({ payload, existingFamilyName, onJoin, onCancel }: Props) {
  const id = useId();
  const parsed = parsePairing(payload);
  const [myName, setMyName] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!parsed.ok) {
    return (
      <section role="alert" data-testid="join-invalid" className="notice-warm p-6">
        <h2 className="text-[23px] font-semibold text-peach-700">This link does not work</h2>
        <p className="mt-2 text-[20px] leading-relaxed text-olive">{parsed.error}</p>
        <button type="button" onClick={onCancel} className={`${secondaryButton} mt-5`}>
          OK
        </button>
      </section>
    );
  }

  const { familyName, secret } = parsed.data;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!myName.trim()) return setError("Please type your name.");
    const data = createFamily(familyName, myName, secret);
    if (!data) return setError("Please use a shorter name.");
    if (!onJoin(data)) setError("This browser could not save your family. Please check your settings.");
  }

  return (
    <section aria-labelledby={`${id}-title`} className={card} data-testid="join-screen">
      <h2 id={`${id}-title`} className="display text-[36px]">
        Join “{familyName}”
      </h2>
      <p className="mt-3 text-[20px] leading-relaxed text-olive-soft">
        Only continue if a family member gave you this link or QR code themselves.
      </p>
      {existingFamilyName && (
        <p data-testid="join-replace-warning" className="notice-warm mt-4 p-4 text-[19px]">
          This phone is already in “{existingFamilyName}”. Joining will replace it.
        </p>
      )}
      <form onSubmit={submit} noValidate className="mt-5 space-y-5">
        <div>
          <label htmlFor={`${id}-me`} className={label}>
            Your name
          </label>
          <input
            id={`${id}-me`}
            data-testid="join-my-name"
            value={myName}
            onChange={(e) => setMyName(e.target.value)}
            maxLength={MEMBER_NAME_MAX}
            autoComplete="given-name"
            className={input}
            placeholder="For example: Rohan"
            aria-invalid={Boolean(error)}
          />
          <p className="mt-2 text-[17px] text-olive-soft">Your family will use this exact name to check your code.</p>
          {error && (
            <p role="alert" className={errorText}>
              {error}
            </p>
          )}
        </div>
        <button type="submit" data-testid="join-family" className={primaryButton}>
          Join family
        </button>
        <button type="button" onClick={onCancel} data-testid="join-cancel" className={secondaryButton}>
          Cancel
        </button>
      </form>
    </section>
  );
}
