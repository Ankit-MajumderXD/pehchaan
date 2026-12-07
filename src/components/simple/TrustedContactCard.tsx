"use client";

import { useId, useState, type FormEvent } from "react";
import {
  NAME_MAX_LENGTH,
  formatPhone,
  telHref,
  validateContact,
  whatsappHref,
} from "@/lib/contact";
import { useTrustedContact } from "./useTrustedContact";
import { Phone, Users, WhatsApp } from "@/components/icons";

const bigButton = "btn";

export function TrustedContactCard({ emphasis = false }: { emphasis?: boolean }) {
  const { contact, save, remove } = useTrustedContact();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string; storage?: string }>({});
  const id = useId();

  function startEditing() {
    setName(contact?.name ?? "");
    setPhone(contact ? formatPhone(contact.phone) : "");
    setErrors({});
    setEditing(true);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = validateContact(name, phone);
    if (!result.ok) {
      setErrors({ name: result.nameError, phone: result.phoneError });
      return;
    }
    if (!save(result.contact)) {
      setErrors({ storage: "This browser could not save the contact. Please check your settings." });
      return;
    }
    setEditing(false);
  }

  if (editing) {
    return (
      <section aria-labelledby={`${id}-title`} className="surface p-6 sm:p-8">
        <h2 id={`${id}-title`} className="flex items-center gap-3 text-[23px] font-semibold">
          <span className="icon-tile"><Users size={22} /></span>
          Someone you trust
        </h2>
        <p className="mt-2 text-[18px] text-olive-soft">Saved only on this phone. Never uploaded.</p>
        <form onSubmit={onSubmit} noValidate className="mt-5 space-y-5" data-testid="contact-form">
          <div>
            <label htmlFor={`${id}-name`} className="field-label">
              Name
            </label>
            <input
              id={`${id}-name`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={NAME_MAX_LENGTH}
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? `${id}-name-error` : undefined}
              className="field"
              placeholder="For example: Priya (daughter)"
            />
            {errors.name && (
              <p id={`${id}-name-error`} className="mt-2 text-[18px] font-semibold text-peach-700">
                {errors.name}
              </p>
            )}
          </div>
          <div>
            <label htmlFor={`${id}-phone`} className="field-label">
              Mobile number
            </label>
            <input
              id={`${id}-phone`}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={20}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? `${id}-phone-error` : undefined}
              className="field"
              placeholder="98765 43210"
            />
            {errors.phone && (
              <p id={`${id}-phone-error`} className="mt-2 text-[18px] font-semibold text-peach-700">
                {errors.phone}
              </p>
            )}
          </div>
          {errors.storage && (
            <p role="alert" className="text-[18px] font-semibold text-peach-700">
              {errors.storage}
            </p>
          )}
          <button type="submit" className={`${bigButton} btn-primary`}>
            Save
          </button>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="btn btn-secondary flex-1"
            >
              Cancel
            </button>
            {contact && (
              <button
                type="button"
                onClick={() => {
                  remove();
                  setEditing(false);
                }}
                className="btn btn-ghost flex-1"
              >
                Remove
              </button>
            )}
          </div>
        </form>
      </section>
    );
  }

  if (!contact) {
    return (
      <section className="surface flex flex-col gap-1 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="icon-tile"><Users size={22} /></span>
          <div>
            <h2 className="text-[23px] font-semibold leading-tight">Someone you trust</h2>
            <p className="mt-2 text-[20px] leading-relaxed text-olive-soft">
              Save someone you trust, so you can call them in one tap.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={startEditing}
          className={`${bigButton} btn-soft mt-5`}
        >
          Add a trusted person
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Your trusted person" className="surface space-y-3 p-5 sm:p-6">
      <p className={emphasis ? "px-1 text-[22px] font-semibold text-olive" : "eyebrow px-1"}>
        {emphasis ? "Talk to someone you trust first." : "Your trusted person"}
      </p>
      <a
        href={telHref(contact.phone)}
        data-testid="call-trusted"
        className={`${bigButton} btn-success`}
      >
        <Phone size={24} />
        Call {contact.name}
      </a>
      <a
        href={whatsappHref(contact.phone)}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="whatsapp-trusted"
        className={`${bigButton} btn-soft`}
      >
        <WhatsApp size={24} />
        WhatsApp {contact.name}
      </a>
      <p className="flex flex-wrap items-center justify-between gap-2 px-2 text-[18px] text-olive-soft">
        <span>{formatPhone(contact.phone)}</span>
        <button
          type="button"
          onClick={startEditing}
          className="link min-h-16 rounded-xl px-3"
        >
          Change
        </button>
      </p>
    </section>
  );
}
