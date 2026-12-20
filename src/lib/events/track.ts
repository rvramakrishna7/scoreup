"use client";

import { useEffect, useRef } from "react";
import { newAnonId } from "@/lib/store/state";
import { useAppStore } from "@/lib/store/store";
import type { EventName, EventProps } from "./catalog";
import { createTracker, type PropsArg } from "./client";

// The browser tracker. Pages call track(...) or useTrackOnce(...); nothing here throws.

const SESSION_KEY = "scoreup:session";
let memorySession: string | null = null;

function sessionId(): string {
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = newAnonId();
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    memorySession ??= newAnonId(); // storage blocked: one id for this page load
    return memorySession;
  }
}

// One tracker and one set of page listeners per page, even when dev HMR reloads this module.
const g = globalThis as unknown as { __scoreupTracker?: ReturnType<typeof createTracker> };

const tracker = (g.__scoreupTracker ??= createTracker({
  fetch: (...a) => window.fetch(...a),
  // Until saved state is loaded the store holds a temporary anon id; send nothing then.
  context: () => {
    if (!useAppStore.persist.hasHydrated()) return null;
    const s = useAppStore.getState();
    return { anonId: s.anonId, persona: s.personaId };
  },
  sessionId,
  isMobile: () => window.matchMedia("(max-width: 767px)").matches,
  now: () => new Date(),
}));

const flags = globalThis as unknown as { __scoreupTrackerListeners?: boolean };
if (typeof window !== "undefined" && !flags.__scoreupTrackerListeners) {
  flags.__scoreupTrackerListeners = true;
  window.addEventListener("pagehide", () => void tracker.flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void tracker.flush();
  });
}

export const track = tracker.track;
export const flushEvents = tracker.flush;

/**
 * Sends an event once per mounted component, when `ready` is true (for example after the
 * store is hydrated). The ref keeps React's development double effects from sending twice.
 */
export function useTrackOnce<N extends EventName>(name: N, ready: boolean, ...args: PropsArg<N>): void {
  const sent = useRef(false);
  const payload = JSON.stringify(args);
  useEffect(() => {
    if (!ready || sent.current) return;
    sent.current = true;
    track(name, ...(JSON.parse(payload) as PropsArg<N>));
  }, [name, ready, payload]);
}

/** Renders nothing; sends the event once when it mounts. For views that return early. */
export function TrackOnce<N extends EventName>({ name, props }: { name: N; props?: EventProps<N> }): null {
  const args = (props === undefined ? [] : [props]) as PropsArg<N>;
  useTrackOnce(name, true, ...args);
  return null;
}
