import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/client";
import { events, rateCounters } from "@/lib/db/schema";
import { EVENT_CATALOG } from "@/lib/events/catalog";
import { RATE_LIMITS } from "@/lib/ratelimit";
import { POST } from "./route";

// SPEC section 5, POST /api/events: size → JSON → Zod → rate limit → insert.

const URL_ = "http://localhost/api/events";

function ev(over: Record<string, unknown> = {}) {
  return {
    name: "persona_selected",
    sessionId: "0b6f2a1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b",
    persona: "P2",
    flow: "activation",
    step: 2,
    props: {},
    clientTs: "2026-12-19T10:00:00.000Z",
    device: "mobile",
    ...over,
  };
}

function post(body: unknown, anon: string | null = randomUUID(), raw?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (anon) headers["x-scoreup-anon"] = anon;
  return POST(new Request(URL_, { method: "POST", headers, body: raw ?? JSON.stringify(body) }));
}

async function count(anon: string) {
  const db = (await getDb())!;
  const r = await db.select({ n: sql<number>`count(*)::int` }).from(events).where(sql`${events.anonId} = ${anon}`);
  return r[0].n;
}

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "pglite://memory");
  (globalThis as { __scoreupDb?: unknown }).__scoreupDb = undefined;
});
afterAll(() => {
  vi.unstubAllEnvs();
  (globalThis as { __scoreupDb?: unknown }).__scoreupDb = undefined;
});
beforeEach(async () => {
  const db = (await getDb())!;
  await db.delete(rateCounters);
});

describe("POST /api/events", () => {
  it("202 stores valid events with the anon id from the header", async () => {
    const anon = randomUUID();
    const res = await post({ events: [ev(), ev({ name: "landing_viewed", step: 1 })] }, anon);
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ accepted: 2 });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await count(anon)).toBe(2);
  });

  it("202 for events with props that match their schema", async () => {
    const res = await post({
      events: [
        ev({ name: "calculator_viewed", flow: "activation", step: 3, props: { gapRupees: 369000 } }),
        ev({ name: "reprice_nudge_shown", flow: "review", step: 1, props: { fromBand: "700-749", toBand: "750-799", savingRupees: 369000 } }),
        ev({ name: "loan_details_confirmed", flow: "review", step: 3, props: { edited: false } }),
        ev({ name: "assumption_changed", flow: null, step: null, props: { field: "currentRate" } }),
        ev({ name: "funnel_viewed", flow: null, step: null, persona: null, props: { mine: true, sample: false } }),
      ],
    });
    expect(res.status).toBe(202);
  });

  it("the catalog is exactly the SPEC section 5 list, with its flows and steps", () => {
    const spec: [string, string | null, number | null][] = [
      ["landing_viewed", "activation", 1], ["persona_selected", "activation", 2], ["calculator_viewed", "activation", 3],
      ["assumption_changed", null, null], ["reprice_nudge_shown", "review", 1], ["sure_review_started", "review", 2],
      ["loan_details_confirmed", "review", 3], ["sure_review_requested", "review", 4], ["switch_offer_shown", "switch", 1],
      ["sure_switch_requested", "switch", 2], ["plan_viewed", "plan", 1], ["action_completed", "plan", 2],
      ["score_update_simulated", "plan", 3], ["sure_alert_offered", "alert", 1], ["sure_alert_enabled", "alert", 2],
      ["dispute_started", "dispute", 1], ["dispute_item_flagged", "dispute", 2], ["dispute_issue_confirmed", "dispute", 3],
      ["sure_dispute_help_requested", "dispute", 4], ["funnel_viewed", null, null], ["case_study_viewed", null, null],
    ];
    expect(Object.entries(EVENT_CATALOG).map(([n, d]) => [n, d.flow, d.step])).toEqual(spec);
  });

  it("400 without a valid anon id header", async () => {
    expect((await post({ events: [ev()] }, null)).status).toBe(400);
    expect((await post({ events: [ev()] }, "not-a-uuid")).status).toBe(400);
  });

  it("400 for broken JSON", async () => {
    expect((await post(null, randomUUID(), "{nope")).status).toBe(400);
  });

  it("400 for an unknown event name, and nothing is stored", async () => {
    const anon = randomUUID();
    const res = await post({ events: [ev(), ev({ name: "hacked" })] }, anon);
    expect(res.status).toBe(400);
    expect(await count(anon)).toBe(0);
  });

  it("400 for props that do not match the event", async () => {
    const bad = [
      ev({ name: "calculator_viewed", step: 3, props: { gapRupees: "a lot" } }),
      ev({ name: "calculator_viewed", step: 3, props: { gapRupees: 368852 } }), // not rounded to ₹1,000
      ev({ name: "calculator_viewed", step: 3, props: { gapRupees: 369000, note: "free text" } }),
      ev({ name: "persona_selected", props: { email: "a@b.c" } }),
      ev({ name: "assumption_changed", flow: null, step: null, props: { field: "password" } }),
    ];
    for (const e of bad) expect((await post({ events: [e] })).status, JSON.stringify(e.props)).toBe(400);
  });

  it("400 when flow or step do not match the catalog", async () => {
    expect((await post({ events: [ev({ flow: "review" })] })).status).toBe(400);
    expect((await post({ events: [ev({ step: 4 })] })).status).toBe(400);
  });

  it("400 for other bad fields", async () => {
    for (const e of [ev({ device: "tablet" }), ev({ persona: "P9" }), ev({ sessionId: "x" }), ev({ clientTs: "yesterday" })]) {
      expect((await post({ events: [e] })).status).toBe(400);
    }
    expect((await post({ events: [] })).status).toBe(400);
    expect((await post({ events: Array.from({ length: 21 }, () => ev()) })).status).toBe(400);
    expect((await post({ events: [ev()], extra: 1 })).status).toBe(400);
  });

  it("413 for a body over 8 KB, before parsing", async () => {
    const res = await post(null, randomUUID(), `{"events":[],"pad":"${"x".repeat(8 * 1024)}"}`);
    expect(res.status).toBe(413);
  });

  it(`429 after ${RATE_LIMITS.perAnonPerMinute} events per anon id per minute; nothing extra stored`, async () => {
    const anon = randomUUID();
    const batch = Array.from({ length: 20 }, () => ev());
    for (let i = 0; i < 3; i++) expect((await post({ events: batch }, anon)).status).toBe(202);
    const res = await post({ events: [ev()] }, anon);
    expect(res.status).toBe(429);
    expect(await count(anon)).toBe(60);
    // another anon id is not affected
    expect((await post({ events: [ev()] })).status).toBe(202);
  });

  it(`429 once the global daily cap of ${RATE_LIMITS.globalPerDay} is reached`, async () => {
    const db = (await getDb())!;
    const day = new Date().toISOString().slice(0, 10);
    await db.insert(rateCounters).values({
      key: `global:${day}`,
      count: RATE_LIMITS.globalPerDay - 1,
      expiresAt: new Date(Date.now() + 2 * 86_400_000),
    });
    const anon = randomUUID();
    expect((await post({ events: [ev()] }, anon)).status).toBe(202);
    expect((await post({ events: [ev()] }, anon)).status).toBe(429);
    expect(await count(anon)).toBe(1);
  });

  it("deletes expired rate counters as it goes", async () => {
    const db = (await getDb())!;
    await db.insert(rateCounters).values({ key: "anon:old:2026-01-01T00:00", count: 5, expiresAt: new Date(Date.now() - 60_000) });
    await post({ events: [ev()] });
    const left = await db.select().from(rateCounters).where(sql`${rateCounters.key} = 'anon:old:2026-01-01T00:00'`);
    expect(left).toHaveLength(0);
  });
});

describe("POST /api/events without a database", () => {
  it("503 and the client is told nothing else", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const saved = (globalThis as { __scoreupDb?: unknown }).__scoreupDb;
    (globalThis as { __scoreupDb?: unknown }).__scoreupDb = undefined;
    const res = await post({ events: [ev()] });
    expect(res.status).toBe(503);
    (globalThis as { __scoreupDb?: unknown }).__scoreupDb = saved;
    vi.stubEnv("DATABASE_URL", "pglite://memory");
  });
});
