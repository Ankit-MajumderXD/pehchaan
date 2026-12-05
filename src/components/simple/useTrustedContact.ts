"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { CONTACT_STORAGE_KEY, parseContact, type TrustedContact } from "@/lib/contact";

// The trusted contact lives only in this browser's localStorage. It is never sent to a server.

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CONTACT_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): string | null {
  try {
    return window.localStorage.getItem(CONTACT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerSnapshot(): string | null {
  return null;
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function useTrustedContact() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const contact = useMemo(() => parseContact(raw), [raw]);

  /** Returns false if the browser refused to save (for example, storage is disabled). */
  const save = useCallback((next: TrustedContact): boolean => {
    try {
      window.localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      return false;
    }
    notify();
    return true;
  }, []);

  const remove = useCallback(() => {
    try {
      window.localStorage.removeItem(CONTACT_STORAGE_KEY);
    } catch {
      // Ignore.
    }
    notify();
  }, []);

  return { contact, save, remove };
}
