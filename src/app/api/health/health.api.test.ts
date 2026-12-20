import { afterEach, describe, expect, it, vi } from "vitest";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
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

  // B-009: a forced failure through the real Neon driver and drizzle, with the fetch failing the
  // way it does on Vercel. The log line must name the real cause and leak no secret.
  describe("with the real Neon driver failing", () => {
    const URL_ = "postgresql://scoreup_app:s3cretPass@ep-cool-sun-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";
    const saved = neonConfig.fetchFunction;
    afterEach(() => {
      neonConfig.fetchFunction = saved;
      vi.restoreAllMocks();
    });

    async function healthLog(fetchFunction: unknown): Promise<string> {
      vi.stubEnv("DATABASE_URL", URL_);
      neonConfig.fetchFunction = fetchFunction;
      store.__scoreupDb = Promise.resolve(drizzle(neon(URL_)));
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const res = await GET();
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ ok: false, db: "down" });
      expect(log).toHaveBeenCalledTimes(1);
      const line = log.mock.calls[0].join(" ");
      for (const secret of ["s3cretPass", "scoreup_app", "ep-cool-sun", "neon.tech", "postgresql://"]) expect(line).not.toContain(secret);
      return line;
    }

    it("logs the network cause (DNS) under Neon's sourceError", async () => {
      const dns = Object.assign(new Error("getaddrinfo ENOTFOUND ep-cool-sun-123456-pooler.ap-southeast-1.aws.neon.tech"), { code: "ENOTFOUND" });
      const line = await healthLog(() => Promise.reject(new TypeError("fetch failed", { cause: dns })));
      expect(line).toContain("health: db error");
      expect(line).toContain("Failed query: select 1");
      expect(line).toContain("NeonDbError: Error connecting to database: TypeError: fetch failed");
      expect(line).toContain("Error [ENOTFOUND]: getaddrinfo ENOTFOUND ***");
    });

    it("logs Postgres's own error and code (wrong password)", async () => {
      const body = JSON.stringify({ message: 'password authentication failed for user "scoreup_app"', code: "28P01", severity: "FATAL", routine: "auth_failed" });
      const line = await healthLog(() => Promise.resolve(new Response(body, { status: 400, headers: { "content-type": "application/json" } })));
      expect(line).toContain('NeonDbError [28P01] (FATAL, auth_failed): password authentication failed for user "***"');
    });
  });
});

