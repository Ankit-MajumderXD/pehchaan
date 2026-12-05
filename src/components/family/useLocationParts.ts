"use client";

import { useSyncExternalStore } from "react";

// Reads the URL hash and query on the client only, so the page can stay static.

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

const empty = () => "";

export function useLocationHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash, empty);
}

export function useLocationSearch(): string {
  return useSyncExternalStore(subscribe, () => window.location.search, empty);
}

/** Removes the hash (which may hold a family key) from the address bar and this history entry. */
export function clearLocationHash() {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, "", pathname + search);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}
