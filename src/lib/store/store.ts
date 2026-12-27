"use client";

import type { ACTION_IDS } from "@/lib/events/catalog";
import { simulatePlanUpdate } from "@/lib/plan/update";
import type { CycleResult } from "@/lib/score/simulate";
import type { Band } from "@/lib/score/bands";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import type { Assumptions } from "@/config/assumptions";
import type { PersonaId } from "@/lib/personas/personas";
import {
  STATE_VERSION,
  STORAGE_KEY,
  freshState,
  parseStoredState,
  safeStorage,
  stateForPersona,
  withActionDone,
  withCardSpend,
  type StoredState,
} from "./state";

type Actions = {
  selectPersona: (id: PersonaId) => void;
  dismissNotice: () => void;
  /** Only call with values from validateAssumptions. */
  setAssumptions: (a: Assumptions) => void;
  requestReview: () => void;
  requestDisputeHelp: () => void;
  setCardSpend: (cardId: string, amount: number) => void;
  setActionDone: (actionId: (typeof ACTION_IDS)[number], done: boolean) => void;
  /** One simulated reporting cycle (T-015, D-044); returns what changed. */
  simulateUpdate: () => { result: CycleResult; alertFired: Band | null };
  enableAlert: () => void;
};

export type AppStore = StoredState & Actions;

// Only data is saved, never the action functions.
const dataOf = (s: AppStore): StoredState => ({
  version: s.version,
  anonId: s.anonId,
  personaId: s.personaId,
  assumptions: s.assumptions,
  cardSpends: s.cardSpends,
  actionsDone: s.actionsDone,
  streakMonths: s.streakMonths,
  cycle: s.cycle,
  score: s.score,
  alertEnabled: s.alertEnabled,
  reviewRequested: s.reviewRequested,
  disputeHelpRequested: s.disputeHelpRequested,
  noticeSeen: s.noticeSeen,
});

const noStorage: PersistStorage<StoredState> = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

const browserStorage = (): PersistStorage<StoredState> =>
  typeof window === "undefined"
    ? noStorage
    : (safeStorage(window.localStorage) as unknown as PersistStorage<StoredState>);

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      ...freshState(),
      selectPersona: (id) => set(stateForPersona(dataOf(get()), id)),
      dismissNotice: () => set({ noticeSeen: true }),
      setAssumptions: (assumptions) => set({ assumptions }),
      requestReview: () => set({ reviewRequested: true }),
      requestDisputeHelp: () => set({ disputeHelpRequested: true }),
      setCardSpend: (cardId, amount) => set(withCardSpend(dataOf(get()), cardId, amount)),
      setActionDone: (actionId, done) => set(withActionDone(dataOf(get()), actionId, done)),
      simulateUpdate: () => {
        const { state, result, alertFired } = simulatePlanUpdate(dataOf(get()));
        set(state);
        return { result, alertFired };
      },
      enableAlert: () => set({ alertEnabled: true }),
    }),
    {
      name: STORAGE_KEY,
      version: STATE_VERSION,
      storage: browserStorage(),
      partialize: dataOf,
      // Older or unknown versions start fresh (SPEC section 4).
      migrate: () => freshState(),
      // Bad saved data starts fresh instead of crashing.
      merge: (persisted, current) => ({ ...current, ...(parseStoredState(persisted) ?? {}) }),
    },
  ),
);

// Persist writes only on set(). Save right away in the browser, so a visitor who only
// browses keeps one anon id across loads, and corrupt or old saved data is replaced now.
if (typeof window !== "undefined") useAppStore.setState({});

const subscribeHydration = (onChange: () => void) => useAppStore.persist.onFinishHydration(onChange);

/** False on the server and until saved state is loaded, so the first render matches the HTML. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeHydration,
    () => useAppStore.persist.hasHydrated(),
    () => false,
  );
}
