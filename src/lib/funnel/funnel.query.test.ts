import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/client";
import { applyMigrations } from "@/lib/db/client";
import { events } from "@/lib/db/schema";
import { FUNNELS } from "./definitions";
import { funnelCounts } from "./query";
import { SAMPLE_FUNNELS } from "./sample";

// SPEC section 5, ordered rule: t1 = first time of step 1 in range; tN = first time of
// step N after t(N-1). A user counts at step N only if tN exists.
// Expected counts below are worked out from the event lists written in each test.

let pg: PGlite;
let db: Db;

beforeAll(async () => {
  pg = new PGlite();
  await applyMigrations(pg);
  db = drizzle(pg) as unknown as Db;
});
afterAll(async () => {
  await pg.close();
});

const DAY = "2026-12-10";
/** Minutes after 10:00 IST on DAY (04:30 UTC). */
const at = (min: number, day = DAY) => new Date(new Date(`${day}T10:00:00+05:30`).getTime() + min * 60_000);

async function add(anon: string, steps: [name: string, min: number, day?: string][]) {
  await db.insert(events).values(
    steps.map(([name, min, day]) => ({
      anonId: anon,
      sessionId: randomUUID(),
      name,
      device: "mobile" as const,
      props: {},
      createdAt: at(min, day),
    })),
  );
}

const users = (r: { steps: { users: number }[] }) => r.steps.map((s) => s.users);
const range = { from: DAY, to: DAY };

describe("FUNNELS", () => {
  it("are built from the catalog flows and steps, review first", () => {
    expect(FUNNELS.map((f) => f.flow)).toEqual(["review", "activation", "switch", "plan", "alert", "dispute"]);
    expect(FUNNELS[0].steps.map((s) => s.name)).toEqual([
      "reprice_nudge_shown",
      "sure_review_started",
      "loan_details_confirmed",
      "sure_review_requested",
    ]);
  });
});

describe("SAMPLE_FUNNELS", () => {
  it("has one count per step for every flow, never going up", () => {
    for (const f of FUNNELS) {
      const c = SAMPLE_FUNNELS[f.flow];
      expect(c, f.flow).toHaveLength(f.steps.length);
      for (let i = 1; i < c.length; i++) expect(c[i], f.flow).toBeLessThanOrEqual(c[i - 1]);
    }
  });
});

describe("funnelCounts (ordered rule)", () => {
  it("counts a full path, a user who skips a step, and an out-of-order user", async () => {
    const [full, skip, outOfOrder, late] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
    // full: 1 → 2 → 3 → 4
    await add(full, [["reprice_nudge_shown", 0], ["sure_review_started", 1], ["loan_details_confirmed", 2], ["sure_review_requested", 3]]);
    // skip: 1 → 3 → 4 (no step 2): counts at step 1 only
    await add(skip, [["reprice_nudge_shown", 0], ["loan_details_confirmed", 2], ["sure_review_requested", 3]]);
    // outOfOrder: 2 before 1, then nothing after 1: counts at step 1 only
    await add(outOfOrder, [["sure_review_started", 0], ["reprice_nudge_shown", 5]]);
    // late: 2, 1, then 2 again after 1: counts at steps 1 and 2
    await add(late, [["sure_review_started", 0], ["reprice_nudge_shown", 5], ["sure_review_started", 6]]);

    const r = await funnelCounts(db, { flow: "review", ...range });
    // step 1: all 4; step 2: full, late = 2; step 3: full = 1; step 4: full = 1
    expect(users(r)).toEqual([4, 2, 1, 1]);
    // dropPct: step 1 has none; 4 → 2 is 50%; 2 → 1 is 50%; 1 → 1 is 0%
    expect(r.steps.map((s) => s.dropPct)).toEqual([0, 50, 50, 0]);
    expect(r.steps[3]).toMatchObject({ name: "sure_review_requested", label: expect.any(String) });
  });

  it("only counts step 1 inside the date range (IST days), and later steps before the range ends", async () => {
    const [before, inside, after] = [randomUUID(), randomUUID(), randomUUID()];
    // 2026-12-20 23:59 IST is still Dec 20 in IST although it is 18:29 UTC
    await add(before, [["plan_viewed", 0, "2026-12-19"], ["action_completed", 1, "2026-12-20"]]);
    await add(inside, [["plan_viewed", 13 * 60 + 59, "2026-12-20"], ["action_completed", 14 * 60 + 5, "2026-12-20"]]); // 23:59 and 00:05 next day
    await add(after, [["plan_viewed", 0, "2026-12-21"]]);
    const r = await funnelCounts(db, { flow: "plan", from: "2026-12-20", to: "2026-12-20" });
    // before: step 1 is outside the range. inside: step 1 at 23:59 IST counts; its step 2
    // at 00:05 on Dec 21 is after the range ends, so it does not. after: outside.
    expect(users(r)).toEqual([1, 0, 0]);
  });

  it("steps stored in one batch (same created_at) still count in order", async () => {
    // The events API stores a batch in one insert, so every row gets the same now().
    const u = randomUUID();
    const at0 = at(0, "2026-12-13");
    await db.insert(events).values(
      ["reprice_nudge_shown", "sure_review_started", "loan_details_confirmed", "sure_review_requested"].map((name) => ({
        anonId: u, sessionId: randomUUID(), name, device: "mobile" as const, props: {}, createdAt: at0,
      })),
    );
    // A second user whose batch has the steps in the wrong order: only step 1 counts.
    const v = randomUUID();
    await db.insert(events).values(
      ["sure_review_started", "reprice_nudge_shown"].map((name) => ({
        anonId: v, sessionId: randomUUID(), name, device: "mobile" as const, props: {}, createdAt: at0,
      })),
    );
    const r = await funnelCounts(db, { flow: "review", from: "2026-12-13", to: "2026-12-13" });
    // u: all 4 steps in insert order. v: step 2 was inserted before step 1, so only step 1.
    expect(users(r)).toEqual([2, 1, 1, 1]);
  });

  it("counts step 1 just after midnight IST on the first day (still the day before in UTC)", async () => {
    const u = randomUUID();
    await add(u, [["sure_alert_offered", -(9 * 60 + 50), "2026-12-22"]]); // 00:10 IST on Dec 22 = 18:40 UTC Dec 21
    await add(randomUUID(), [["sure_alert_offered", -(10 * 60 + 5), "2026-12-22"]]); // 23:55 IST on Dec 21
    const r = await funnelCounts(db, { flow: "alert", from: "2026-12-22", to: "2026-12-22" });
    expect(users(r)).toEqual([1, 0]);
  });

  it("mine: only the given anon id", async () => {
    const me = randomUUID();
    await add(me, [["dispute_started", 0, "2026-12-11"], ["dispute_item_flagged", 1, "2026-12-11"]]);
    await add(randomUUID(), [["dispute_started", 0, "2026-12-11"]]);
    const all = await funnelCounts(db, { flow: "dispute", from: "2026-12-11", to: "2026-12-11" });
    const mine = await funnelCounts(db, { flow: "dispute", from: "2026-12-11", to: "2026-12-11", anonId: me });
    expect(users(all)).toEqual([2, 1, 0, 0]);
    expect(users(mine)).toEqual([1, 1, 0, 0]);
  });

  it("no events: zeros, not an error", async () => {
    const r = await funnelCounts(db, { flow: "alert", from: "2026-01-01", to: "2026-01-31" });
    expect(users(r)).toEqual([0, 0]);
    expect(r.steps.map((s) => s.dropPct)).toEqual([0, 0]);
  });

  it("a user is counted once per step even with repeated events", async () => {
    const u = randomUUID();
    await add(u, [["switch_offer_shown", 0, "2026-12-12"], ["switch_offer_shown", 1, "2026-12-12"], ["sure_switch_requested", 2, "2026-12-12"], ["sure_switch_requested", 3, "2026-12-12"]]);
    const r = await funnelCounts(db, { flow: "switch", from: "2026-12-12", to: "2026-12-12" });
    expect(users(r)).toEqual([1, 1]);
  });
});
