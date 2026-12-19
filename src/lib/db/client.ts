import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// Which database the server uses (SPEC sections 1 and 12):
// - no DATABASE_URL: none, and the APIs answer 503 (previews until T-012);
//   in `next dev` (not on Vercel) PGlite instead
// - pglite://...: in-memory Postgres for local dev, tests and CI; refused on Vercel
// - postgres(ql)://...: Neon over HTTP, as the least-privilege app role

export type DbConfig = { kind: "none" } | { kind: "pglite" } | { kind: "neon"; url: string };

export function dbConfigFrom(env: Record<string, string | undefined>): DbConfig {
  const url = env.DATABASE_URL?.trim();
  if (!url) {
    // `npm run dev` without .env.local uses PGlite (AGENTS.md); never on Vercel.
    return env.NODE_ENV === "development" && !env.VERCEL ? { kind: "pglite" } : { kind: "none" };
  }
  if (url.startsWith("pglite://")) {
    if (env.VERCEL) throw new Error("DATABASE_URL=pglite:// is not allowed on Vercel; use the Neon URL");
    return { kind: "pglite" };
  }
  if (/^postgres(ql)?:\/\//.test(url)) {
    // A URL the driver cannot parse would be echoed, password included, in its error.
    try {
      new URL(url);
    } catch {
      throw new Error("DATABASE_URL is not a valid postgres:// URL");
    }
    return { kind: "neon", url };
  }
  throw new Error("DATABASE_URL must be pglite://memory or a postgres:// URL");
}

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

/** Applies the SQL migrations in drizzle/ to a PGlite instance (idempotent). */
export async function applyMigrations(pg: PGlite): Promise<void> {
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(drizzle(pg), { migrationsFolder: MIGRATIONS_FOLDER });
}

/**
 * The neon-http driver has no transactions, so they are not part of this type. Writes that
 * must be atomic, such as the rate counters (T-008), are single statements, for example
 * `insert ... on conflict (key) do update set count = rate_counters.count + 1 returning count`.
 */
export type Db = Omit<PgDatabase<PgQueryResultHKT, typeof schema>, "transaction">;

// Kept on globalThis so a module reload in `next dev` does not start a new, empty PGlite.
const store = globalThis as unknown as { __scoreupDb?: Promise<Db | null> };

/** The shared database for this server process, or null when none is configured. */
export function getDb(): Promise<Db | null> {
  store.__scoreupDb ??= Promise.resolve()
    .then(() => open(dbConfigFrom(process.env)))
    .catch((e: unknown) => {
      store.__scoreupDb = undefined; // a failed open is retried on the next request
      throw e;
    });
  return store.__scoreupDb;
}

async function open(config: DbConfig): Promise<Db | null> {
  switch (config.kind) {
    case "none":
      return null;
    case "pglite": {
      const { PGlite } = await import("@electric-sql/pglite");
      const { drizzle } = await import("drizzle-orm/pglite");
      const pg = new PGlite();
      await applyMigrations(pg);
      return drizzle(pg, { schema }) as unknown as Db;
    }
    case "neon": {
      const { neon } = await import("@neondatabase/serverless");
      const { drizzle } = await import("drizzle-orm/neon-http");
      return drizzle(neon(config.url), { schema }) as unknown as Db;
    }
  }
}
