"use client";

import { useSyncExternalStore } from "react";

// The address's query string as React state (D-057). replaceSearchless() changes the address
// through history.replaceState(null, ...), which Next.js's router also follows, and tells
// every reader, so a view that waits on the query string re-renders even when nothing in
// the app store changes.
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}

export function useLocationSearch(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
}

/** Replace the address without a navigation, and re-render the readers of the query string. */
export function replaceAddress(url: string) {
  window.history.replaceState(null, "", url);
  for (const l of listeners) l();
}
