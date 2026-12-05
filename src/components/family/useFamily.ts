"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { FAMILY_STORAGE_KEY, parseFamily, serializeFamily, type FamilyData } from "@/lib/family/storage";

// The family record lives only in this browser's localStorage. It is never sent to a server.

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === FAMILY_STORAGE_KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** undefined = storage cannot be read at all (for example, blocked by browser settings). */
function getSnapshot(): string | null | undefined {
  try {
    return window.localStorage.getItem(FAMILY_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

const SERVER: unique symbol = Symbol("server");
const getServerSnapshot = (): typeof SERVER => SERVER;

const notify = () => listeners.forEach((l) => l());

export type FamilyState =
  | { status: "loading" }
  | { status: "unavailable" }
  | ReturnType<typeof parseFamily>;

export function useFamily() {
  const raw = useSyncExternalStore<string | null | undefined | typeof SERVER>(subscribe, getSnapshot, getServerSnapshot);

  const state: FamilyState = useMemo(() => {
    if (raw === SERVER) return { status: "loading" };
    if (raw === undefined) return { status: "unavailable" };
    return parseFamily(raw);
  }, [raw]);

  /** Returns false if the browser refused to save. */
  const save = useCallback((data: FamilyData): boolean => {
    try {
      window.localStorage.setItem(FAMILY_STORAGE_KEY, serializeFamily(data));
    } catch {
      return false;
    }
    notify();
    return true;
  }, []);

  const reset = useCallback(() => {
    try {
      window.localStorage.removeItem(FAMILY_STORAGE_KEY);
    } catch {
      // Ignore.
    }
    notify();
  }, []);

  return { state, save, reset };
}
