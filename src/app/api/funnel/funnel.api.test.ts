import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/lib/db/client";
import { events, rateCounters } from "@/lib/db/schema";
import { SAMPLE_FUNNELS } from "@/lib/funnel/sample";
import { RATE_LIMITS } from "@/lib/ratelimit";
import { POST } from "../events/route";
import { GET } from "./route";

// SPEC section 5, GET /api/funnel.

const store = globalThis as { __scoreupDb?: unknown };

function get(query: string, anon?: string) {
  const headers: Record<string, string> = {};
  if (anon) headers["x-scoreup-anon"] = anon;
  return GET(new Request(`http://localhost/api/funnel?${query}`, { headers }));
}

// The clock is fixed at 12:00:30 IST on 2026-12-19 (06:30:30 UTC), so no test runs across
// midnight IST or a minute boundary. Only Date is faked; PGlite timers stay real.
const NOW = new Date("2026-12-19T06:30:30.000Z");
const today = () => "2026-12-19";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "pglite://memory");
  store.__scoreupDb = undefined;
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  store.__scoreupDb = undefined;
});
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  const db = (await getDb())!;
  await db.delete(rateCounters);
});

describe("GET /api/funnel", () => {
  it("200 with ordered counts for real events, no-store", async () => {
    const db = (await getDb())!;
    const anon = randomUUID();
    await db.insert(events).values(
      ["reprice_nudge_shown", "sure_review_started"].map((name, i) => ({
        anonId: anon, sessionId: randomUUID(), name, device: "desktop" as const, props: {}, createdAt: new Date(Date.now() - 60_000 + i * 1000),
      })),
    );
    const res = await get(`flow=review&from=${today()}&to=${today()}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({ flow: "review", from: today(), to: today(), sample: false });
    expect(body.steps.map((s: { users: number }) => s.users)).toEqual([1, 1, 0, 0]);
  });

  it("a batch sent through POST /api/events counts every step in order", async () => {
    // The database stamps created_at with its own real clock, so this test uses the real
    // clock and the default 30-day range, which always contains "now" (also at midnight).
    vi.useRealTimers();
    const anon = randomUUID();
    const sessionId = randomUUID();
    const batch = ["reprice_nudge_shown", "sure_review_started", "loan_details_confirmed", "sure_review_requested"].map((name) => ({
      name, sessionId, device: "mobile",
      props: name === "reprice_nudge_shown" ? { fromBand: "700-749", toBand: "750-799", savingRupees: 369000 }
        : name === "loan_details_confirmed" ? { edited: false }
        : name === "sure_review_requested" ? { savingRupees: 369000 } : {},
    }));
    const res = await POST(new Request("http://localhost/api/events", {
      method: "POST", headers: { "content-type": "application/json", "x-scoreup-anon": anon }, body: JSON.stringify({ events: batch }),
    }));
    expect(res.status).toBe(202);
    const body = await (await get("flow=review&mine=1", anon)).json();
    expect(body.steps.map((s: { users: number }) => s.users)).toEqual([1, 1, 1, 1]);
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  });

  it("defaults: review flow, the last 30 days up to today", async () => {
    const body = await (await get("")).json();
    expect(body.flow).toBe("review");
    expect(body.to).toBe(today());
    // 30 days including today: from = today - 29 days
    const from = new Date(`${today()}T00:00:00Z`);
    from.setUTCDate(from.getUTCDate() - 29);
    expect(body.from).toBe(from.toISOString().slice(0, 10));
  });

  it("mine=1 reads the anon id from the header only", async () => {
    const db = (await getDb())!;
    const me = randomUUID();
    await db.insert(events).values([
      { anonId: me, sessionId: randomUUID(), name: "plan_viewed", device: "mobile" as const, props: {}, createdAt: new Date(Date.now() - 1000) },
      { anonId: randomUUID(), sessionId: randomUUID(), name: "plan_viewed", device: "mobile" as const, props: {}, createdAt: new Date(Date.now() - 1000) },
    ]);
    const mine = await (await get(`flow=plan&mine=1`, me)).json();
    expect(mine.steps[0].users).toBe(1);
    expect((await get(`flow=plan&mine=1`)).status).toBe(400); // no header
    expect((await get(`flow=plan&mine=1&anon=${me}`)).status).toBe(400); // never from the URL
  });

  it("sample=1 returns the fixed sample counts and never touches the database", async () => {
    const saved = store.__scoreupDb;
    const touched = vi.fn();
    store.__scoreupDb = new Proxy({}, { get: () => (touched(), () => Promise.reject(new Error("db used"))) });
    try {
      const res = await get("flow=review&sample=1");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.sample).toBe(true);
      expect(body.steps.map((s: { users: number }) => s.users)).toEqual(SAMPLE_FUNNELS.review);
      expect(touched).not.toHaveBeenCalled();
    } finally {
      store.__scoreupDb = saved;
    }
  });

  it("400 for a bad flow, bad dates, from after to, or more than 90 days", async () => {
    for (const q of ["flow=nope", "from=2026-13-01", "from=2026-02-30", "from=0000-01-01&to=0000-01-02", "to=9999-12-31", "from=2019-12-31", "from=yesterday", "from=2026-12-10&to=2026-12-01", "from=2026-01-01&to=2026-04-01", "mine=2", "sample=yes", "flow=review&x=1"]) {
      const res = await get(q);
      expect(res.status, q).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    // exactly 90 days (Jan 1 to Mar 31) is allowed
    expect((await get("from=2026-01-01&to=2026-03-31")).status).toBe(200);
  });

  it(`429 after ${RATE_LIMITS.funnelReadsPerMinute} reads in a minute`, async () => {
    const db = (await getDb())!;
    const minute = new Date().toISOString().slice(0, 16);
    await db.insert(rateCounters).values({ key: `funnel:${minute}`, count: RATE_LIMITS.funnelReadsPerMinute, expiresAt: new Date(Date.now() + 120_000) });
    const res = await get("flow=review");
    expect(res.status).toBe(429);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("503 without a database, and when it throws", async () => {
    const saved = store.__scoreupDb;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      vi.stubEnv("DATABASE_URL", "");
      store.__scoreupDb = undefined;
      expect((await get("flow=review")).status).toBe(503);
      // The cleanup and the read limit work; the funnel query itself fails.
      let call = 0;
      store.__scoreupDb = Promise.resolve({
        execute: () => (++call <= 2 ? Promise.resolve({ rows: [{ count: 1 }] }) : Promise.reject(new Error("postgresql://u:secret@h"))),
      });
      const res = await get("flow=review");
      expect(res.status).toBe(503);
      expect(call).toBe(3);
      expect(await res.text()).not.toContain("secret");
      expect(log).toHaveBeenCalledWith("funnel: db not configured (DATABASE_URL is not set for this environment)");
      expect(log).toHaveBeenCalledWith("funnel: db error Error: ***");
      expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    } finally {
      log.mockRestore();
      store.__scoreupDb = saved;
      vi.stubEnv("DATABASE_URL", "pglite://memory");
    }
  });
});
