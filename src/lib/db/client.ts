import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

// Which database the server uses (SPEC sections 1 and 12):
// - no DATABASE_URL: none, and the APIs answer 503 (previews until T-012)
// - pglite://...: in-memory Postgres for local dev, tests and CI; refused on Vercel
// - postgres(ql)://...: Neon over HTTP, as the least-privilege app role

export type DbConfig = { kind: "none" } | { kind: "pglite" } | { kind: "neon"; url: string };

export function dbConfigFrom(env: Record<string, string | undefined>): DbConfig {
  const url = env.DATABASE_URL?.trim();
  if (!url) return { kind: "none" };
  if (url.startsWith("pglite://")) {
    if (env.VERCEL) throw new Error("DATABASE_URL=pglite:// is not allowed on Vercel; use the Neon URL");
    return { kind: "pglite" };
  }
  if (/^postgres(ql)?:\/\//.test(url)) return { kind: "neon", url };
  throw new Error("DATABASE_URL must be pglite://memory or a postgres:// URL");
}

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

/** Applies the SQL migrations in drizzle/ to a PGlite instance (idempotent). */
export async function applyMigrations(pg: PGlite): Promise<void> {
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(drizzle(pg), { migrationsFolder: MIGRATIONS_FOLDER });
}

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

let cached: Promise<Db | null> | undefined;

/** The shared database for this server process, or null when none is configured. */
export function getDb(): Promise<Db | null> {
  cached ??= open(dbConfigFrom(process.env));
  return cached;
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
