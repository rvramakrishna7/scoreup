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
    const res = await post({ events: [ev()] }, null);
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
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
      ev({ name: "calculator_viewed", step: 3, props: { gapRupees: 378490 } }), // not rounded to ₹1,000
      ev({ name: "calculator_viewed", step: 3, props: { gapRupees: 378000, note: "free text" } }),
      ev({ name: "persona_selected", props: { email: "a@b.c" } }),
      ev({ name: "assumption_changed", flow: null, step: null, props: { field: "password" } }),
    ];
    for (const e of bad) expect((await post({ events: [e] })).status, JSON.stringify(e.props)).toBe(400);
  });

  it("400 when flow or step do not match the catalog", async () => {
    expect((await post({ events: [ev({ flow: "review" })] })).status).toBe(400);
    expect((await post({ events: [ev({ step: 4 })] })).status).toBe(400);
  });

  it("400 for a clientTs Postgres cannot store or that is far off, and no counter moves", async () => {
    const anon = randomUUID();
    for (const ts of ["0000-01-01T00:00:00Z", "2019-12-31T23:59:59Z", "2999-01-01T00:00:00Z"]) {
      const res = await post({ events: [ev({ clientTs: ts })] }, anon);
      expect(res.status, ts).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    const db = (await getDb())!;
    expect(await db.select().from(rateCounters)).toHaveLength(0);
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
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("413 from the content-length header alone", async () => {
    const res = await POST(
      new Request(URL_, {
        method: "POST",
        headers: { "content-type": "application/json", "x-scoreup-anon": randomUUID(), "content-length": "99999" },
        body: JSON.stringify({ events: [ev()] }),
      }),
    );
    expect(res.status).toBe(413);
  });

  it("400 when the body stream fails", async () => {
    const body = new ReadableStream({ pull: (c) => c.error(new Error("aborted")) });
    const res = await POST(
      new Request(URL_, { method: "POST", headers: { "x-scoreup-anon": randomUUID() }, body, duplex: "half" } as RequestInit),
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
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

  it("a rejected batch is not counted: a smaller batch still fits", async () => {
    const anon = randomUUID();
    const batch = (n: number) => ({ events: Array.from({ length: n }, () => ev()) });
    expect((await post(batch(20), anon)).status).toBe(202);
    expect((await post(batch(20), anon)).status).toBe(202);
    expect((await post(batch(15), anon)).status).toBe(202); // 55
    const res = await post(batch(20), anon); // would be 75
    expect(res.status).toBe(429);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect((await post(batch(5), anon)).status).toBe(202); // exactly 60
    expect(await count(anon)).toBe(60);
  });

  it("a batch refused by the global cap does not use up the per-id limit", async () => {
    const db = (await getDb())!;
    const day = new Date().toISOString().slice(0, 10);
    await db.insert(rateCounters).values({ key: `global:${day}`, count: RATE_LIMITS.globalPerDay - 5, expiresAt: new Date(Date.now() + 86_400_000) });
    const anon = randomUUID();
    expect((await post({ events: Array.from({ length: 10 }, () => ev()) }, anon)).status).toBe(429);
    const rows = await db.select().from(rateCounters).where(sql`${rateCounters.key} like ${"anon:" + anon + ":%"}`);
    expect(rows.every((r) => r.count === 0)).toBe(true);
    expect((await post({ events: Array.from({ length: 5 }, () => ev()) }, anon)).status).toBe(202);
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
  const store = globalThis as { __scoreupDb?: unknown };

  it("503 when no database is configured", async () => {
    const saved = store.__scoreupDb;
    try {
      vi.stubEnv("DATABASE_URL", "");
      store.__scoreupDb = undefined;
      const res = await post({ events: [ev()] });
      expect(res.status).toBe(503);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "unavailable" });
    } finally {
      store.__scoreupDb = saved;
      vi.stubEnv("DATABASE_URL", "pglite://memory");
    }
  });

  it("503 when the database throws, logging a masked, readable cause (B-009) and leaking nothing", async () => {
    const saved = store.__scoreupDb;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const err = Object.assign(new Error("password authentication failed for postgresql://u:secret@h/db"), { code: "28P01" });
      store.__scoreupDb = Promise.resolve({ execute: () => Promise.reject(err) });
      const res = await post({ events: [ev()] });
      expect(res.status).toBe(503);
      expect(await res.text()).not.toContain("secret");
      expect(log).toHaveBeenCalledWith("events: db error Error [28P01]: password authentication failed for ***");
      expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    } finally {
      log.mockRestore();
      store.__scoreupDb = saved;
    }
  });
});
