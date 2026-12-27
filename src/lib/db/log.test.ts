import { afterEach, describe, expect, it, vi } from "vitest";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { dbConfigFrom } from "./client";
import { describeDbError, logDbError, logDbMissing } from "./log";

// B-009: the log said only "db error Error none", so the cause was lost. Each caught error is
// now logged with its name, code and message, and the same for its causes, with connection
// strings, hosts, users, passwords and query parameters masked.
const URL_WITH_SECRET = "postgresql://scoreup_app:s3cretPass@ep-cool-sun-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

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
  });

  it("reads non-Error values and stops at a few causes", () => {
    expect(describeDbError("boom")).toBe("string: boom");
    expect(describeDbError(null)).toBe("unknown: none");
    const loop: Error & { cause?: unknown } = new Error("a");
    loop.cause = loop;
    expect(describeDbError(loop)).toBe("Error: a");
  });
});

describe("describeDbError, more shapes (B-009 review)", () => {
  it("masks values Postgres quotes, IPv6, other TLDs, single-quoted names and URL-encoded passwords", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://app:p%40ss-word@ep-x-1-pooler.aws.neon.tech/db");
    const msgs = [
      'invalid input syntax for type uuid: "anon-123-user"',
      "connect ECONNREFUSED 2600:1f18:abcd::1:443",
      "getaddrinfo ENOTFOUND host.example.dev",
      "role 'someone' does not exist",
      "auth failed with p@ss-word on ep-x-1",
    ];
    const line = msgs.map((m) => describeDbError(new Error(m))).join(" ");
    for (const leak of ["anon-123", "2600:1f18", "example.dev", "someone", "p@ss-word", "ep-x-1"]) expect(line).not.toContain(leak);
    expect(line).toContain("invalid input syntax for type uuid");
    expect(line).toContain("ECONNREFUSED");
    expect(describeDbError(new Error("at 17:11:05 the query failed"))).toBe("Error: at 17:11:05 the query failed");
  });

  it("reads an AggregateError's own errors (Node's happy eyeballs)", () => {
    const a = Object.assign(new Error("connect ECONNREFUSED 10.0.0.1:443"), { code: "ECONNREFUSED" });
    const e = Object.assign(new AggregateError([a], ""), { code: "ECONNREFUSED" });
    expect(describeDbError(e)).toBe("AggregateError [ECONNREFUSED] | cause Error [ECONNREFUSED]: connect ECONNREFUSED ***");
  });
});

describe("describeDbError, empty code (v1.0.1)", () => {
  it("leaves out an empty code instead of printing []", () => {
    const e = Object.assign(new Error("password authentication failed"), { name: "NeonDbError", code: "" });
    expect(describeDbError(e)).toBe("NeonDbError: password authentication failed");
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
