"use client";

import { useId, useState, type FormEvent } from "react";
import { generateSecret } from "@/lib/family/code";
import { FAMILY_NAME_MAX, MEMBER_NAME_MAX, parsePairing, payloadFromPastedText } from "@/lib/family/pairing";
import { createFamily, type FamilyData } from "@/lib/family/storage";
import { card, errorText, input, label, primaryButton, secondaryButton } from "./ui";
import { QrCode, Users } from "@/components/icons";

type Props = {
  onCreate: (data: FamilyData) => boolean;
  /** Called with a valid pairing payload taken from a pasted link. */
  onJoinPayload: (payload: string) => void;
};

/** First visit: start a new family on this phone, or join one with a link. */
export function SetupFamily({ onCreate, onJoinPayload }: Props) {
  const id = useId();
  const [familyName, setFamilyName] = useState("");
  const [myName, setMyName] = useState("");
  const [link, setLink] = useState("");
  const [errors, setErrors] = useState<{ family?: string; me?: string; link?: string; storage?: string }>({});

  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!familyName.trim()) next.family = "Please type a family name.";
    if (!myName.trim()) next.me = "Please type your name.";
    if (next.family || next.me) return setErrors(next);
    // The secret comes from the browser's secure random generator and is stored only on this phone.
    const data = createFamily(familyName, myName, generateSecret());
    if (!data) return setErrors({ family: "Please use a shorter name." });
    if (!onCreate(data)) setErrors({ storage: "This browser could not save your family. Please check your settings." });
  }

  function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = payloadFromPastedText(link);
    const parsed = parsePairing(payload);
    if (!parsed.ok) return setErrors({ link: parsed.error });
    setErrors({});
    onJoinPayload(payload);
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby={`${id}-new`} className={card}>
        <h2 id={`${id}-new`} className="flex items-center gap-3 text-[23px] font-semibold">
          <span className="icon-tile">
            <Users size={22} />
          </span>
          Start a new family
        </h2>
        <p className="mt-2 text-[18px] text-olive-soft">Do this on one phone. Then add the other phones.</p>
        <form onSubmit={create} noValidate className="mt-5 space-y-5" data-testid="create-form">
          <div>
            <label htmlFor={`${id}-fam`} className={label}>
              Family name
            </label>
            <input
              id={`${id}-fam`}
              data-testid="family-name"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              maxLength={FAMILY_NAME_MAX}
              className={input}
              placeholder="For example: The Sharmas"
              aria-invalid={Boolean(errors.family)}
            />
            {errors.family && <p className={errorText}>{errors.family}</p>}
          </div>
          <div>
            <label htmlFor={`${id}-me`} className={label}>
              Your name
            </label>
            <input
              id={`${id}-me`}
              data-testid="my-name"
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
              maxLength={MEMBER_NAME_MAX}
              autoComplete="given-name"
              className={input}
              placeholder="For example: Papa"
              aria-invalid={Boolean(errors.me)}
            />
            {errors.me && <p className={errorText}>{errors.me}</p>}
          </div>
          {errors.storage && (
            <p role="alert" className={errorText}>
              {errors.storage}
            </p>
          )}
          <button type="submit" data-testid="create-family" className={primaryButton}>
            Create family
          </button>
        </form>
      </section>

      <section aria-labelledby={`${id}-join`} className={card}>
        <h2 id={`${id}-join`} className="flex items-center gap-3 text-[23px] font-semibold">
          <span className="icon-tile">
            <QrCode size={22} />
          </span>
          Join your family
        </h2>
        <p className="mt-2 text-[18px] text-olive-soft">
          Scan the family QR code with this phone&apos;s camera, or paste the family link here.
        </p>
        <form onSubmit={join} noValidate className="mt-5 space-y-5" data-testid="join-link-form">
          <div>
            <label htmlFor={`${id}-link`} className={label}>
              Family link
            </label>
            <input
              id={`${id}-link`}
              data-testid="join-link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className={input}
              placeholder="Paste the link"
              aria-invalid={Boolean(errors.link)}
            />
            {errors.link && (
              <p role="alert" data-testid="join-link-error" className={errorText}>
                {errors.link}
              </p>
            )}
          </div>
          <button type="submit" data-testid="join-with-link" className={secondaryButton}>
            Continue
          </button>
        </form>
      </section>
    </div>
  );
}
