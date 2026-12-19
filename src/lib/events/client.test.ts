import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTracker, type TrackerDeps } from "./client";

// SPEC section 5: the client batches events, never shows errors and retries at most once.

const ANON = "3f2b8c1e-4d5a-4b6c-8e7f-9a0b1c2d3e4f";
const SESSION = "0b6f2a1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b";

type Call = { url: string; init: RequestInit; body: { events: Record<string, unknown>[] } };

function setup(statuses: (number | "network")[] = [202], over: Partial<TrackerDeps> = {}) {
  const calls: Call[] = [];
  let i = 0;
  const fetchFn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init, body: JSON.parse(String(init.body)) });
    const s = statuses[Math.min(i++, statuses.length - 1)];
    if (s === "network") throw new TypeError("Failed to fetch");
    return new Response(null, { status: s });
  });
  const tracker = createTracker({
    fetch: fetchFn as unknown as typeof fetch,
    context: () => ({ anonId: ANON, persona: "P2" }),
    sessionId: () => SESSION,
    isMobile: () => true,
    now: () => new Date("2026-12-19T10:00:00.000Z"),
    ...over,
  });
  return { tracker, calls, fetchFn };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("event tracker", () => {
  it("batches events and sends them after a short delay with the anon id header", async () => {
    const { tracker, calls } = setup();
    tracker.track("landing_viewed");
    tracker.track("persona_selected");
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("/api/events");
    expect(new Headers(calls[0].init.headers).get("x-scoreup-anon")).toBe(ANON);
    expect(calls[0].init.keepalive).toBe(true);
    expect(calls[0].body.events).toEqual([
      { name: "landing_viewed", sessionId: SESSION, persona: "P2", flow: "activation", step: 1, props: {}, clientTs: "2026-12-19T10:00:00.000Z", device: "mobile" },
      { name: "persona_selected", sessionId: SESSION, persona: "P2", flow: "activation", step: 2, props: {}, clientTs: "2026-12-19T10:00:00.000Z", device: "mobile" },
    ]);
  });

  it("sends at once when 20 events are waiting, and never more than 20 per request", async () => {
    const { tracker, calls } = setup();
    for (let n = 0; n < 25; n++) tracker.track("landing_viewed");
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toHaveLength(1);
    expect(calls[0].body.events).toHaveLength(20);
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls).toHaveLength(2);
    expect(calls[1].body.events).toHaveLength(5);
  });

  it("flush() sends right away (used when the page is hidden)", async () => {
    const { tracker, calls } = setup();
    tracker.track("sure_review_requested", { savingRupees: 369000 });
    await tracker.flush();
    expect(calls).toHaveLength(1);
    expect(calls[0].body.events[0]).toMatchObject({ name: "sure_review_requested", flow: "review", step: 4, props: { savingRupees: 369000 } });
  });

  it("drops an event whose props do not match the catalog, so the batch still goes through", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { tracker, calls } = setup();
    // @ts-expect-error wrong prop type on purpose
    tracker.track("calculator_viewed", { gapRupees: "lots" });
    tracker.track("calculator_viewed", { gapRupees: 378490 }); // not rounded
    tracker.track("landing_viewed");
    await tracker.flush();
    expect(calls[0].body.events.map((e) => e.name)).toEqual(["landing_viewed"]);
    warn.mockRestore();
  });

  it("retries once after a network error or 5xx, then gives up silently", async () => {
    const { tracker, calls } = setup(["network", 503, 503]);
    tracker.track("landing_viewed");
    await tracker.flush();
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(2);
    tracker.track("persona_selected");
    await tracker.flush();
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(4); // the new batch gets its own single retry; the old one is gone
    expect(calls[3].body.events.map((e) => e.name)).toEqual(["persona_selected"]);
  });

  it("does not retry 400, 413 or 429", async () => {
    for (const s of [400, 413, 429]) {
      const { tracker, calls } = setup([s]);
      tracker.track("landing_viewed");
      await tracker.flush();
      await vi.advanceTimersByTimeAsync(5000);
      expect(calls, String(s)).toHaveLength(1);
    }
  });

  it("never throws to the page, even if fetch itself throws synchronously", async () => {
    const { tracker } = setup([202], {
      fetch: (() => {
        throw new Error("boom");
      }) as unknown as typeof fetch,
    });
    expect(() => tracker.track("landing_viewed")).not.toThrow();
    await expect(tracker.flush()).resolves.toBeUndefined();
  });

  it("uses desktop when the screen is wide and null persona when none is picked", async () => {
    const { tracker, calls } = setup([202], { isMobile: () => false, context: () => ({ anonId: ANON, persona: null }) });
    tracker.track("landing_viewed");
    await tracker.flush();
    expect(calls[0].body.events[0]).toMatchObject({ device: "desktop", persona: null });
  });

  it("sends nothing when there is no anon id yet", async () => {
    const { tracker, calls } = setup([202], { context: () => null });
    tracker.track("landing_viewed");
    await tracker.flush();
    expect(calls).toHaveLength(0);
  });

  it("an anon id change flushes the old queue with the old header first", async () => {
    let anon = ANON;
    const { tracker, calls } = setup([202], { context: () => ({ anonId: anon, persona: "P2" }) });
    tracker.track("landing_viewed");
    anon = "9a9a9a9a-1b1b-4c4c-8d8d-2e2e2e2e2e2e";
    tracker.track("persona_selected");
    await tracker.flush();
    expect(calls.map((c) => [new Headers(c.init.headers).get("x-scoreup-anon"), c.body.events.map((e) => e.name)])).toEqual([
      [ANON, ["landing_viewed"]],
      [anon, ["persona_selected"]],
    ]);
  });

  it("later events do not push the 2 s send back", async () => {
    const { tracker, calls } = setup();
    tracker.track("landing_viewed");
    await vi.advanceTimersByTimeAsync(1500);
    tracker.track("persona_selected");
    await vi.advanceTimersByTimeAsync(500);
    expect(calls).toHaveLength(1);
    expect(calls[0].body.events).toHaveLength(2);
  });
});
