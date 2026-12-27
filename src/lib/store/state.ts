import { z } from "zod";
import { LIMITS, defaultAssumptions, spreadFor, validateAssumptions, type Assumptions } from "@/config/assumptions";
import { getPersona, type PersonaId } from "@/lib/personas/personas";
import { SCORE_MAX, SCORE_MIN } from "@/lib/score/bands";
import { PAID_ACTION_ID, markPaidOnTime, unmarkPaidOnTime } from "@/lib/score/streak";
import type { ACTION_IDS } from "@/lib/events/catalog";

type ActionId = (typeof ACTION_IDS)[number];
const REDUCE_ACTION_ID: ActionId = "reduce-utilisation";

// Browser state saved under localStorage "scoreup:v1" (SPEC section 4). Pure helpers,
// so the rules can be unit tested without a browser.

export const STORAGE_KEY = "scoreup:v1";
// v2 (PRD F2 v0.8): assumptions hold the repo rate and spreads. Older saved states start fresh.
export const STATE_VERSION = 2;

export type StoredState = {
  version: 2;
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

/** Random v4 UUID. randomUUID needs a secure context (https or localhost); fall back to getRandomValues. */
export function newAnonId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function freshState(): StoredState {
  return {
    version: 2,
    anonId: newAnonId(),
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
  version: z.literal(2),
  anonId: z.uuid(),
  personaId: z.enum(["P1", "P2", "P3"]).nullable(),
  assumptions: z.unknown(),
  cardSpends: z.record(z.string(), z.number().int().nonnegative().max(LIMITS.maxCardSpend)),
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

/**
 * Start a persona's journey from their mock score. Keeps the anon id, notice and assumption
 * edits. Picking the persona already in use keeps their progress.
 */
export function stateForPersona(state: StoredState, id: PersonaId): StoredState {
  if (state.personaId === id) return state;
  const persona = getPersona(id);
  return {
    ...state,
    personaId: id,
    score: persona.score,
    // The calculator starts from the persona's mock loan, including its spread (the persona's rate
    // at the default repo rate); repo and spread edits are kept (D-031, PRD F2 v0.8).
    assumptions: {
      ...state.assumptions,
      loanAmount: persona.loan.outstanding,
      tenureYears: persona.loan.tenureYearsLeft,
      currentSpread: spreadFor(defaultAssumptions, persona.loan.rate),
    },
    cardSpends: {},
    actionsDone: [],
    streakMonths: 0,
    cycle: 0,
    alertEnabled: false,
    reviewRequested: false,
    disputeHelpRequested: false,
  };
}

/**
 * Saves an edited card spend (whole rupees) for a card of the current persona; else no change.
 * A changed spend changes the amount the pay-down action asks for, so a done pay-down is
 * cleared (D-044).
 */
export function withCardSpend(state: StoredState, cardId: string, amount: number): StoredState {
  if (!state.personaId || !Number.isInteger(amount) || amount < 0 || amount > LIMITS.maxCardSpend) return state;
  const card = getPersona(state.personaId).cards.find((c) => c.id === cardId);
  if (!card) return state;
  const before = Object.hasOwn(state.cardSpends, cardId) ? state.cardSpends[cardId] : card.balance;
  const actionsDone = before === amount ? state.actionsDone : state.actionsDone.filter((a) => a !== REDUCE_ACTION_ID);
  return { ...state, cardSpends: { ...state.cardSpends, [cardId]: amount }, actionsDone };
}

/** Marks an action done (once) or not done for this cycle. Paid on time also moves the streak. */
export function withActionDone(state: StoredState, actionId: ActionId, done: boolean): StoredState {
  if (actionId === PAID_ACTION_ID) return done ? markPaidOnTime(state) : unmarkPaidOnTime(state);
  const rest = state.actionsDone.filter((a) => a !== actionId);
  return { ...state, actionsDone: done ? [...rest, actionId] : rest };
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
