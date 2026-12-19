import { sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";

// SPEC section 5. Counters live in rate_counters; each check is one atomic upsert
// (the neon-http driver has no transactions). Keys use UTC.

export const RATE_LIMITS = {
  perAnonPerMinute: 60,
  globalPerDay: 50_000,
  funnelReadsPerMinute: 120,
} as const;

const CLEANUP_BATCH = 50;

/** Adds n to a counter and returns the new count. */
async function bump(db: Db, key: string, n: number, expiresAt: Date): Promise<number> {
  const rows = await db.execute<{ count: number }>(sql`
    insert into rate_counters (key, count, expires_at) values (${key}, ${n}, ${expiresAt.toISOString()})
    on conflict (key) do update set count = rate_counters.count + ${n}
    returning count`);
  return Number(rowsOf<{ count: number }>(rows)[0].count);
}

/** PGlite and neon-http (fullResults) both return { rows }; a bare array is accepted too. */
function rowsOf<T>(r: unknown): T[] {
  return Array.isArray(r) ? (r as T[]) : ((r as { rows: T[] }).rows ?? []);
}

/** Deletes a small batch of expired counters (SPEC section 4). */
export async function cleanupExpired(db: Db, now: Date): Promise<void> {
  await db.execute(sql`
    delete from rate_counters where key in (
      select key from rate_counters where expires_at < ${now.toISOString()} limit ${CLEANUP_BATCH})`);
}

export type LimitResult = { ok: true } | { ok: false; scope: "anon" | "global" };

/**
 * Counts n events for this anon id and globally. The global counter is only touched when
 * the per-id limit passed, so one noisy id cannot use up the daily cap.
 */
export async function checkEventLimits(db: Db, anonId: string, n: number, now = new Date()): Promise<LimitResult> {
  const iso = now.toISOString();
  const minute = iso.slice(0, 16);
  const day = iso.slice(0, 10);
  const perAnon = await bump(db, `anon:${anonId}:${minute}`, n, new Date(now.getTime() + 2 * 60_000));
  if (perAnon > RATE_LIMITS.perAnonPerMinute) return { ok: false, scope: "anon" };
  const global = await bump(db, `global:${day}`, n, new Date(now.getTime() + 2 * 86_400_000));
  if (global > RATE_LIMITS.globalPerDay) return { ok: false, scope: "global" };
  return { ok: true };
}

/** Global read limit for GET /api/funnel (T-010). */
export async function checkFunnelReadLimit(db: Db, now = new Date()): Promise<boolean> {
  const minute = now.toISOString().slice(0, 16);
  const count = await bump(db, `funnel:${minute}`, 1, new Date(now.getTime() + 2 * 60_000));
  return count <= RATE_LIMITS.funnelReadsPerMinute;
}
