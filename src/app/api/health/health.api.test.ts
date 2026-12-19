import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

// connection() needs a Next request scope; the build output proves the route is dynamic.
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

// SPEC section 5: 200 {"ok": true, "db": "up", "ms"} or 503 {"ok": false, "db": "down"}.

const store = globalThis as { __scoreupDb?: unknown };

afterEach(() => {
  vi.unstubAllEnvs();
  store.__scoreupDb = undefined;
});

describe("GET /api/health", () => {
  it("200 with the round trip when the database answers", async () => {
    vi.stubEnv("DATABASE_URL", "pglite://memory");
    store.__scoreupDb = undefined;
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, db: "up" });
    expect(Number.isInteger(body.ms)).toBe(true);
    expect(res.headers.get("cache-control")).toBe("no-store");
    // This test starts PGlite and applies the migrations itself (about 6 s while the other
    // database test files start theirs in parallel), so it gets more than the default 5 s.
  }, 20_000);

  it("503 when no database is configured", async () => {
    vi.stubEnv("DATABASE_URL", "");
    store.__scoreupDb = undefined;
    const res = await GET();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ ok: false, db: "down" });
  });

  it("calls connection() before touching the database, so it never prerenders", async () => {
    const src = (await import("node:fs")).readFileSync(new URL("./route.ts", import.meta.url), "utf8");
    expect(src.indexOf("await connection()")).toBeGreaterThan(-1);
    expect(src.indexOf("await connection()")).toBeLessThan(src.indexOf("getDb()"));
  });

  it("503 when the database fails, without leaking the error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    store.__scoreupDb = Promise.resolve({
      execute: () => Promise.reject(new Error("password authentication failed for postgresql://u:secret@h/db")),
    });
    const res = await GET();
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(text).not.toContain("secret");
    expect(JSON.parse(text)).toEqual({ ok: false, db: "down" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });
});
