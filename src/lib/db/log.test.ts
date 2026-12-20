import { afterEach, describe, expect, it, vi } from "vitest";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { dbConfigFrom } from "./client";
import { describeDbError, logDbError, logDbMissing } from "./log";

// B-009: the log said only "db error Error none", so the cause was lost. Each caught error is
// now logged with its name, code and message, and the same for its causes, with connection
// strings, hosts, users, passwords and query parameters masked.
const URL_WITH_SECRET = "postgresql://scoreup_app:s3cretPass@ep-cool-sun-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";

afterEach(() => vi.restoreAllMocks());

function neonError(message: string, code?: string) {
  return Object.assign(new Error(message), { name: "NeonDbError", ...(code ? { code } : {}) });
}

describe("describeDbError", () => {
  it("names the real cause under drizzle's wrapper, with its code", () => {
    const cause = neonError('password authentication failed for user "scoreup_app"', "28P01");
    const e = new DrizzleQueryError("select 1", ["a-session-id"], cause);
    const line = describeDbError(e);
    expect(line).toContain("Error: Failed query: select 1");
    expect(line).toContain('cause NeonDbError [28P01]: password authentication failed for user "***"');
    expect(line).not.toContain("a-session-id"); // query parameters are never logged
    expect(line).not.toContain("scoreup_app");
  });

  it("masks connection strings, hosts, users and passwords", () => {
    const e = neonError(`connect failed for ${URL_WITH_SECRET} (host ep-cool-sun-123456.ap-southeast-1.aws.neon.tech, password=s3cretPass, user=scoreup_app, 10.1.2.3:5432)`);
    const line = describeDbError(e);
    for (const secret of ["s3cretPass", "ep-cool-sun", "neon.tech", "scoreup_app", "10.1.2.3", "postgresql://"]) {
      expect(line).not.toContain(secret);
    }
    expect(line).toContain("NeonDbError: connect failed for *** (host ***, password=***, user=***, ***)");
  });

  it("masks the values of the configured DATABASE_URL wherever they appear", () => {
    vi.stubEnv("DATABASE_URL", URL_WITH_SECRET);
    const e = new Error("role s3cretPass is odd; db neondb on ep-cool-sun-123456");
    const line = describeDbError(e);
    expect(line).not.toContain("s3cretPass");
    expect(line).not.toContain("ep-cool-sun-123456");
    vi.unstubAllEnvs();
  });

  it("reads non-Error values and stops at a few causes", () => {
    expect(describeDbError("boom")).toBe("string: boom");
    expect(describeDbError(null)).toBe("unknown: none");
    const loop: Error & { cause?: unknown } = new Error("a");
    loop.cause = loop;
    expect(describeDbError(loop).split("cause").length).toBeLessThanOrEqual(5);
  });
});

describe("logDbError", () => {
  it("writes one readable line for a forced database failure (bad DATABASE_URL)", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    let caught: unknown;
    try {
      dbConfigFrom({ DATABASE_URL: "psql 'postgresql://u:pw@host.neon.tech/db'", VERCEL: "1" });
    } catch (e) {
      caught = e;
    }
    logDbError("health", caught);
    expect(spy).toHaveBeenCalledTimes(1);
    const line = spy.mock.calls[0].join(" ");
    expect(line).toBe("health: db error Error: DATABASE_URL must be pglite://memory or a postgres:// URL");
  });
});

describe("logDbMissing", () => {
  it("says plainly that no database is configured", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logDbMissing("events");
    expect(spy.mock.calls[0].join(" ")).toBe("events: db not configured (DATABASE_URL is not set for this environment)");
  });
});
