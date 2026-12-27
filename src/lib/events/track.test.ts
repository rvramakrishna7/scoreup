import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The browser glue in track.ts, run in node with stubbed browser globals (no DOM library).

const state = { hydrated: false, anonId: "3f2b8c1e-4d5a-4b6c-8e7f-9a0b1c2d3e4f", personaId: "P2" as string | null };
vi.mock("@/lib/store/store", () => ({
  useAppStore: {
    persist: { hasHydrated: () => state.hydrated },
    getState: () => ({ anonId: state.anonId, personaId: state.personaId }),
  },
}));

type Listener = () => void;

function stubBrowser(opts: { storageBlocked?: boolean } = {}) {
  const winListeners: Record<string, Listener[]> = {};
  const docListeners: Record<string, Listener[]> = {};
  const store = new Map<string, string>();
  const fetchMock = vi.fn(async () => new Response(null, { status: 202 }));
  const doc = {
    visibilityState: "visible",
    addEventListener: (t: string, l: Listener) => (docListeners[t] ??= []).push(l),
  };
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", {
    addEventListener: (t: string, l: Listener) => (winListeners[t] ??= []).push(l),
    fetch: fetchMock,
    matchMedia: () => ({ matches: true }),
    sessionStorage: {
      getItem: (k: string) => {
        if (opts.storageBlocked) throw new Error("SecurityError");
        return store.get(k) ?? null;
      },
      setItem: (k: string, v: string) => {
        if (opts.storageBlocked) throw new Error("SecurityError");
        store.set(k, v);
      },
    },
  });
  const fire = (target: "window" | "document", t: string) =>
    ((target === "window" ? winListeners : docListeners)[t] ?? []).forEach((l) => l());
  const sentNames = () =>
    fetchMock.mock.calls.flatMap((c) => (JSON.parse(String((c as unknown as [string, RequestInit])[1].body)) as { events: { name: string; sessionId: string }[] }).events);
  return { fetchMock, fire, doc, sentNames, winListeners };
}

beforeEach(() => {
  // Each test is a fresh page load: no tracker or listeners from an earlier test.
  const g = globalThis as { __scoreupTracker?: unknown; __scoreupTrackerListeners?: unknown };
  delete g.__scoreupTracker;
  delete g.__scoreupTrackerListeners;
  vi.resetModules();
  vi.useFakeTimers();
  state.hydrated = true;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("browser tracker", () => {
  it("sends nothing before saved state is loaded (no temporary anon id)", async () => {
    const b = stubBrowser();
    state.hydrated = false;
    const { track, flushEvents } = await import("./track");
    track("landing_viewed");
    await flushEvents();
    await vi.advanceTimersByTimeAsync(3000);
    expect(b.fetchMock).not.toHaveBeenCalled();
  });

  it("flushes on pagehide", async () => {
    const b = stubBrowser();
    const { track } = await import("./track");
    track("landing_viewed");
    b.fire("window", "pagehide");
    await vi.advanceTimersByTimeAsync(0);
    expect(b.sentNames().map((e) => e.name)).toEqual(["landing_viewed"]);
  });

  it("flushes when the tab is hidden, not when it becomes visible", async () => {
    const b = stubBrowser();
    const { track } = await import("./track");
    track("landing_viewed");
    b.fire("document", "visibilitychange");
    await vi.advanceTimersByTimeAsync(0);
    expect(b.fetchMock).not.toHaveBeenCalled();
    b.doc.visibilityState = "hidden";
    b.fire("document", "visibilitychange");
    await vi.advanceTimersByTimeAsync(0);
    expect(b.fetchMock).toHaveBeenCalledTimes(1);
  });

  it("keeps one session id per tab in sessionStorage", async () => {
    const b = stubBrowser();
    const { track, flushEvents } = await import("./track");
    track("landing_viewed");
    track("persona_selected");
    await flushEvents();
    const ids = new Set(b.sentNames().map((e) => e.sessionId));
    expect(ids.size).toBe(1);
    expect([...ids][0]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("falls back to one session id per page load when storage is blocked", async () => {
    const b = stubBrowser({ storageBlocked: true });
    const { track, flushEvents } = await import("./track");
    track("landing_viewed");
    track("persona_selected");
    await flushEvents();
    expect(new Set(b.sentNames().map((e) => e.sessionId)).size).toBe(1);
  });

  it("adds the page listeners only once, even if the module loads again", async () => {
    const b = stubBrowser();
    await import("./track");
    vi.resetModules();
    await import("./track");
    expect(b.winListeners.pagehide).toHaveLength(1);
  });
});
