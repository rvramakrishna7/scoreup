import { z } from "zod";
import { defaultAssumptions, validateAssumptions, type Assumptions } from "@/config/assumptions";
import { getPersona, type PersonaId } from "@/lib/personas/personas";
import { SCORE_MAX, SCORE_MIN } from "@/lib/score/bands";

// Browser state saved under localStorage "scoreup:v1" (SPEC section 4). Pure helpers,
// so the rules can be unit tested without a browser.

export const STORAGE_KEY = "scoreup:v1";
export const STATE_VERSION = 1;

export type StoredState = {
  version: 1;
  anonId: string;
  personaId: PersonaId | null;
  assumptions: Assumptions;
  cardSpends: Record<string, number>;
  actionsDone: string[];
  streakMonths: number;
  cycle: number;
  score: number;
  alertEnabled: boolean;
  reviewRequested: boolean;
  disputeHelpRequested: boolean;
  noticeSeen: boolean;
};

export function freshState(): StoredState {
  return {
    version: 1,
    anonId: crypto.randomUUID(),
    personaId: null,
    assumptions: defaultAssumptions,
    cardSpends: {},
    actionsDone: [],
    streakMonths: 0,
    cycle: 0,
    score: SCORE_MIN,
    alertEnabled: false,
    reviewRequested: false,
    disputeHelpRequested: false,
    noticeSeen: false,
  };
}

const storedSchema = z.object({
  version: z.literal(1),
  anonId: z.uuid(),
  personaId: z.enum(["P1", "P2", "P3"]).nullable(),
  assumptions: z.unknown(),
  cardSpends: z.record(z.string(), z.number().nonnegative()),
  actionsDone: z.array(z.string()),
  streakMonths: z.number().int().nonnegative(),
  cycle: z.number().int().nonnegative(),
  score: z.number().int().min(SCORE_MIN).max(SCORE_MAX),
  alertEnabled: z.boolean(),
  reviewRequested: z.boolean(),
  disputeHelpRequested: z.boolean(),
  noticeSeen: z.boolean(),
});

/** Saved state if it is valid and current, otherwise null (the caller starts fresh). */
export function parseStoredState(raw: unknown): StoredState | null {
  const r = storedSchema.safeParse(raw);
  if (!r.success) return null;
  const assumptions = validateAssumptions(r.data.assumptions);
  if (!assumptions.ok) return null;
  return { ...r.data, assumptions: assumptions.value };
}

/** Start a persona's journey from their mock score. Keeps the anon id, notice and assumption edits. */
export function stateForPersona(state: StoredState, id: PersonaId): StoredState {
  return {
    ...state,
    personaId: id,
    score: getPersona(id).score,
    cardSpends: {},
    actionsDone: [],
    streakMonths: 0,
    cycle: 0,
    alertEnabled: false,
    reviewRequested: false,
    disputeHelpRequested: false,
  };
}

type StringStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type StorageValue = { state: unknown; version?: number };

/** JSON storage that never throws: corrupt text reads as empty, blocked storage is ignored. */
export function safeStorage(storage: StringStorage) {
  return {
    getItem(name: string): StorageValue | null {
      try {
        const text = storage.getItem(name);
        return text === null ? null : (JSON.parse(text) as StorageValue);
      } catch {
        return null;
      }
    },
    setItem(name: string, value: StorageValue) {
      try {
        storage.setItem(name, JSON.stringify(value));
      } catch {
        // storage full or blocked: the app keeps working for this visit
      }
    },
    removeItem(name: string) {
      try {
        storage.removeItem(name);
      } catch {
        // ignore
      }
    },
  };
}
