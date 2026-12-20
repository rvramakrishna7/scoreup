import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyMigrations, dbConfigFrom } from "./client";

// SPEC section 4: migrations apply on PGlite; the app role can only do what it needs.

describe("migrations on PGlite", () => {
  let pg: PGlite;

  beforeAll(async () => {
    pg = new PGlite();
    await applyMigrations(pg);
  });
  afterAll(async () => {
    await pg.close();
  });

  it("creates events and rate_counters with the SPEC columns", async () => {
    const cols = await pg.query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns
       where table_schema = 'public' and table_name in ('events', 'rate_counters')
       order by table_name, ordinal_position`,
    );
    const by = (t: string) => cols.rows.filter((r) => r.table_name === t).map((r) => r.column_name);
    expect(by("events")).toEqual([
      "id", "anon_id", "session_id", "name", "flow", "step", "persona", "props", "device", "client_ts", "created_at",
    ]);
    expect(by("rate_counters")).toEqual(["key", "count", "expires_at"]);
  });

  it("has no column for IP address or user agent", async () => {
    const cols = await pg.query<{ column_name: string }>(
      `select column_name from information_schema.columns where table_schema = 'public'`,
    );
    for (const { column_name } of cols.rows) expect(column_name).not.toMatch(/ip|agent|ua$/i);
  });

  it("creates the two indexes", async () => {
    const idx = await pg.query<{ indexname: string }>(
      `select indexname from pg_indexes where tablename = 'events' order by indexname`,
    );
    expect(idx.rows.map((r) => r.indexname)).toEqual(
      expect.arrayContaining(["events_anon_created", "events_name_created"]),
    );
  });

  it("rejects a device other than mobile or desktop", async () => {
    await expect(
      pg.query(
        `insert into events (anon_id, session_id, name, device)
         values (gen_random_uuid(), gen_random_uuid(), 'persona_selected', 'tablet')`,
      ),
    ).rejects.toThrow(/events_device_check/);
  });

  it("is safe to apply twice", async () => {
    await expect(applyMigrations(pg)).resolves.toBeUndefined();
  });

  it("the role migration itself can run twice while the role exists", async () => {
    const sqlText = readFileSync(path.join(process.cwd(), "drizzle", "0001_app_role.sql"), "utf8");
    for (const stmt of sqlText.split("--> statement-breakpoint")) await pg.exec(stmt);
    const r = await pg.query<{ n: number }>("select count(*)::int as n from pg_roles where rolname = 'scoreup_app'");
    expect(r.rows[0].n).toBe(1);
  });

  describe("app role scoreup_app (least privilege)", () => {
    beforeAll(async () => {
      await pg.query("set role scoreup_app");
    });
    afterAll(async () => {
      await pg.query("reset role");
    });

    it("cannot log in until the owner sets a password", async () => {
      await pg.query("reset role");
      const r = await pg.query<{ rolcanlogin: boolean }>(
        `select rolcanlogin from pg_roles where rolname = 'scoreup_app'`,
      );
      expect(r.rows[0].rolcanlogin).toBe(false);
      await pg.query("set role scoreup_app");
    });

    it("can insert and read events", async () => {
      await pg.query(
        `insert into events (anon_id, session_id, name, device)
         values ('3f2b8c1e-4d5a-4b6c-8e7f-9a0b1c2d3e4f', '3f2b8c1e-4d5a-4b6c-8e7f-9a0b1c2d3e40', 'persona_selected', 'mobile')`,
      );
      const r = await pg.query<{ n: number }>("select count(*)::int as n from events");
      expect(r.rows[0].n).toBeGreaterThan(0);
    });

    it("cannot update or delete events, or change the schema", async () => {
      await expect(pg.query("update events set name = 'x'")).rejects.toThrow(/permission denied/);
      await expect(pg.query("delete from events")).rejects.toThrow(/permission denied/);
      await expect(pg.query("drop table events")).rejects.toThrow(/must be owner|permission denied/);
      await expect(pg.query("create table t (id int)")).rejects.toThrow(/permission denied/);
      await expect(pg.query("truncate events")).rejects.toThrow(/permission denied/);
    });

    it("cannot read the migration journal", async () => {
      await expect(pg.query("select * from drizzle.__drizzle_migrations")).rejects.toThrow(/permission denied/);
    });

    it("can run the atomic rate-limit upsert planned for T-008", async () => {
      const upsert = `insert into rate_counters (key, count, expires_at) values ('anon:x:2026-12-19T10:00', 1, now() + interval '2 minutes')
         on conflict (key) do update set count = rate_counters.count + 1 returning count`;
      await pg.query(upsert);
      const r = await pg.query<{ count: number }>(upsert);
      expect(r.rows[0].count).toBe(2);
      await pg.query(`delete from rate_counters where expires_at < now() + interval '1 hour'`);
    });

    it("can insert, update and delete rate counters", async () => {
      await pg.query(`insert into rate_counters (key, count, expires_at) values ('global:2026-12-19', 1, now())`);
      await pg.query(`update rate_counters set count = count + 1 where key = 'global:2026-12-19'`);
      await pg.query(`delete from rate_counters where key = 'global:2026-12-19'`);
    });
  });
});

describe("dbConfigFrom (which database to use)", () => {
  it("no DATABASE_URL: no database (APIs return 503)", () => {
    expect(dbConfigFrom({})).toEqual({ kind: "none" });
  });

  it("next dev without DATABASE_URL (no .env.local): in-memory PGlite, never on Vercel", () => {
    expect(dbConfigFrom({ NODE_ENV: "development" })).toEqual({ kind: "pglite" });
    expect(dbConfigFrom({ NODE_ENV: "development", VERCEL: "1" })).toEqual({ kind: "none" });
    expect(dbConfigFrom({ NODE_ENV: "production" })).toEqual({ kind: "none" });
  });

  it("pglite:// outside Vercel: in-memory PGlite", () => {
    expect(dbConfigFrom({ DATABASE_URL: "pglite://memory" })).toEqual({ kind: "pglite" });
  });

  it("pglite:// on Vercel is refused (never a silent fallback)", () => {
    expect(() => dbConfigFrom({ DATABASE_URL: "pglite://memory", VERCEL: "1" })).toThrow(/pglite/i);
  });

  it("a postgres URL: Neon", () => {
    expect(dbConfigFrom({ DATABASE_URL: "postgresql://u:p@host/db" })).toEqual({
      kind: "neon",
      url: "postgresql://u:p@host/db",
    });
  });

  it("a postgres URL that does not parse is refused without echoing it", () => {
    const bad = "postgresql://u:s3cret@ho st/db";
    try {
      dbConfigFrom({ DATABASE_URL: bad });
      expect.unreachable();
    } catch (e) {
      expect(String(e)).toMatch(/not a valid postgres/);
      expect(String(e)).not.toContain("s3cret");
    }
  });

  it("anything else is refused", () => {
    expect(() => dbConfigFrom({ DATABASE_URL: "mysql://x" })).toThrow();
  });
});

describe("getDb", () => {
  it("retries after a failed open instead of caching the error", async () => {
    const { getDb } = await import("./client");
    const before = process.env.DATABASE_URL;
    process.env.DATABASE_URL = "mysql://nope";
    await expect(getDb()).rejects.toThrow();
    process.env.DATABASE_URL = "";
    await expect(getDb()).resolves.toBeNull();
    process.env.DATABASE_URL = before;
    (globalThis as { __scoreupDb?: unknown }).__scoreupDb = undefined;
  });
});
