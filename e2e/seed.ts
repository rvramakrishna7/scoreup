import type { BrowserContext, Page } from "@playwright/test";
import type { PersonaId } from "../src/lib/personas/personas";
import { STATE_VERSION, STORAGE_KEY, freshState, stateForPersona } from "../src/lib/store/state";

/** Saved state for a persona with the usage notice already closed. */
export function seededState(personaId: PersonaId) {
  const state = { ...stateForPersona(freshState(), personaId), noticeSeen: true };
  return JSON.stringify({ state, version: STATE_VERSION });
}

/** Seed localStorage once, before the first page script runs. Later reloads keep app changes. */
export async function seedPersona(target: Page | BrowserContext, personaId: PersonaId) {
  await target.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem("scoreup-seeded")) {
        localStorage.setItem(key, value);
        sessionStorage.setItem("scoreup-seeded", "1");
      }
    },
    [STORAGE_KEY, seededState(personaId)] as const,
  );
}
