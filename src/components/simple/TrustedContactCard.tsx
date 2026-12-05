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
        <h2 id={`${id}-title`} className="flex items-center gap-3 text-2xl font-bold">
          <span className="icon-tile"><Users size={22} /></span>
          Someone you trust
        </h2>
        <p className="mt-2 text-lg text-neutral-300">Saved only on this phone. Never uploaded.</p>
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
              <p id={`${id}-name-error`} className="mt-2 text-lg font-semibold text-amber-300">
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
              <p id={`${id}-phone-error`} className="mt-2 text-lg font-semibold text-amber-300">
                {errors.phone}
              </p>
            )}
          </div>
          {errors.storage && (
            <p role="alert" className="text-lg font-semibold text-amber-300">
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
                className="btn btn-secondary flex-1 text-neutral-300"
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
          <p className="text-[22px] leading-relaxed text-neutral-200">
            Save someone you trust, so you can call them in one tap.
          </p>
        </div>
        <button
          type="button"
          onClick={startEditing}
          className={`${bigButton} btn-outline-lime mt-5`}
        >
          Add a trusted person
        </button>
      </section>
    );
  }

  return (
    <section aria-label="Your trusted person" className="space-y-3">
      {emphasis && (
        <p className="text-[22px] font-semibold text-white">Talk to someone you trust first.</p>
      )}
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
        className={`${bigButton} btn-outline-lime`}
      >
        <WhatsApp size={24} />
        WhatsApp {contact.name}
      </a>
      <p className="flex flex-wrap items-center justify-between gap-2 text-lg text-neutral-400">
        <span>{formatPhone(contact.phone)}</span>
        <button
          type="button"
          onClick={startEditing}
          className="min-h-16 rounded-xl px-3 font-semibold text-lime-300 underline decoration-lime-400/50 underline-offset-4 hover:text-lime-200"
        >
          Change
        </button>
      </p>
    </section>
  );
}
