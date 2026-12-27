import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "@/config/assumptions";
import { freshState, newAnonId, parseStoredState, safeStorage, stateForPersona } from "./state";

const UUID = "3f2b8c1e-4d5a-4b6c-8e7f-9a0b1c2d3e4f";

describe("freshState", () => {
  it("starts with no persona, default assumptions, the notice unseen and a random anon id", () => {
    const a = freshState();
    expect(a).toMatchObject({
      version: 2,
      personaId: null,
      assumptions: defaultAssumptions,
      actionsDone: [],
      streakMonths: 0,
      cycle: 0,
      alertEnabled: false,
      reviewRequested: false,
      disputeHelpRequested: false,
      noticeSeen: false,
    });
    expect(a.anonId).toMatch(/^[0-9a-f-]{36}$/);
    expect(freshState().anonId).not.toBe(a.anonId);
  });
});

describe("parseStoredState (bad data resets, never crashes)", () => {
  const good = { ...freshState(), anonId: UUID, personaId: "P2", score: 735 };

  it("keeps valid saved state", () => {
    expect(parseStoredState(good)).toEqual(good);
  });

  it.each([
    ["null", null],
    ["a string", "hello"],
    ["an array", [1, 2]],
    ["an older version", { ...good, version: 0 }],
    ["a v1 state with the old rate shape", { ...good, version: 1 }],
    ["an unknown persona", { ...good, personaId: "P9" }],
    ["a score out of range", { ...good, score: 1200 }],
    ["a bad anon id", { ...good, anonId: "not-a-uuid" }],
    ["broken assumptions", { ...good, assumptions: { ...defaultAssumptions, tenureYears: 99 } }],
    ["a missing field", Object.fromEntries(Object.entries(good).filter(([k]) => k !== "noticeSeen"))],
  ])("returns null for %s", (_name, raw) => {
    expect(parseStoredState(raw)).toBeNull();
  });
});

describe("stateForPersona", () => {
  it("starts the persona's journey from their mock score and keeps anon id and notice", () => {
    const before = { ...freshState(), anonId: UUID, noticeSeen: true, cycle: 3, actionsDone: ["x"] };
    const after = stateForPersona(before, "P1");
    expect(after).toMatchObject({ personaId: "P1", score: 680, cycle: 0, actionsDone: [], anonId: UUID, noticeSeen: true });
  });

  it("loads the persona's mock loan into the assumptions and keeps spread and repo edits", () => {
    const edited = {
      ...freshState(),
      assumptions: { ...defaultAssumptions, repoRate: 6.5, bandSpreads: { ...defaultAssumptions.bandSpreads, "800+": 1 }, currentSpread: 3 },
    };
    const after = stateForPersona(edited, "P1");
    // Rohit's loan is 9.35% at the 6.00% repo rate: spread 3.35, which moves with an edited repo.
    expect(after.assumptions).toMatchObject({ loanAmount: 45_00_000, tenureYears: 18, currentSpread: 3.35, repoRate: 6.5 });
    expect(after.assumptions.bandSpreads["800+"]).toBe(1);
  });

  it("keeps progress when the same persona is picked again", () => {
    const current = { ...freshState(), personaId: "P2" as const, score: 752, cycle: 1, actionsDone: ["pay-down"] };
    expect(stateForPersona(current, "P2")).toEqual(current);
  });
});

describe("newAnonId", () => {
  it("makes a v4 UUID even without crypto.randomUUID (plain http on a LAN)", () => {
    const original = crypto.randomUUID;
    try {
      Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
      expect(newAnonId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
    }
  });
});

describe("safeStorage", () => {
  const memory = (initial: Record<string, string> = {}) => {
    const data = { ...initial };
    return {
      getItem: (k: string) => data[k] ?? null,
      setItem: (k: string, v: string) => void (data[k] = v),
      removeItem: (k: string) => void delete data[k],
      data,
    };
  };

  it("returns null for text that is not JSON", () => {
    const s = safeStorage(memory({ k: "{not json" }));
    expect(s.getItem("k")).toBeNull();
  });

  it("round-trips JSON", () => {
    const m = memory();
    const s = safeStorage(m);
    s.setItem("k", { state: { a: 1 }, version: 1 });
    expect(s.getItem("k")).toEqual({ state: { a: 1 }, version: 1 });
  });

  it("does not throw when the browser blocks storage", () => {
    const s = safeStorage({
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    expect(s.getItem("k")).toBeNull();
    expect(() => s.setItem("k", { state: {}, version: 1 })).not.toThrow();
    expect(() => s.removeItem("k")).not.toThrow();
  });
});
