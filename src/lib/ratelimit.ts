import { sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";

// SPEC section 5. Counters live in rate_counters; each check is one atomic upsert
// (the neon-http driver has no transactions). Keys use UTC.

export const RATE_LIMITS = {
  perAnonPerMinute: 60,
  globalPerDay: 50_000,
  // 4 reads per /case-study view, so 150 views a minute (B-007, D-065)
  funnelReadsPerMinute: 600,
} as const;

const CLEANUP_BATCH = 50;

/**
 * Adds n to a counter only if the result stays within the limit, in one atomic statement.
 * Returns false (and counts nothing) when it would pass the limit. n is at most 20, far
 * below every limit, so the first insert always fits.
 */
async function take(db: Db, key: string, n: number, limit: number, expiresAt: Date): Promise<boolean> {
  const rows = await db.execute(sql`
    insert into rate_counters (key, count, expires_at) values (${key}, ${n}, ${expiresAt.toISOString()})
    on conflict (key) do update set count = rate_counters.count + ${n}
      where rate_counters.count + ${n} <= ${limit}
    returning count`);
  return rowsOf(rows).length > 0;
}

/** Gives back n that were taken (when a later check refused the batch). */
async function giveBack(db: Db, key: string, n: number): Promise<void> {
  await db.execute(sql`update rate_counters set count = greatest(count - ${n}, 0) where key = ${key}`);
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
 * Counts n events for this anon id, then globally. A refused batch is not counted, so a
 * smaller batch can still fit. The global counter is only touched when the per-id check
 * passed. Known risk (accepted by the SPEC; a firewall rule only if free, PRD F6): a client
 * that keeps inventing anon ids can still use up the global daily cap.
 */
export async function checkEventLimits(db: Db, anonId: string, n: number, now = new Date()): Promise<LimitResult> {
  const iso = now.toISOString();
  const anonKey = `anon:${anonId}:${iso.slice(0, 16)}`;
  if (!(await take(db, anonKey, n, RATE_LIMITS.perAnonPerMinute, new Date(now.getTime() + 2 * 60_000)))) {
    return { ok: false, scope: "anon" };
  }
  if (!(await take(db, `global:${iso.slice(0, 10)}`, n, RATE_LIMITS.globalPerDay, new Date(now.getTime() + 2 * 86_400_000)))) {
    await giveBack(db, anonKey, n);
    return { ok: false, scope: "global" };
  }
  return { ok: true };
}

/** Gives back a batch that was counted but could not be stored. */
export async function releaseEventLimits(db: Db, anonId: string, n: number, now: Date): Promise<void> {
  const iso = now.toISOString();
  await giveBack(db, `anon:${anonId}:${iso.slice(0, 16)}`, n);
  await giveBack(db, `global:${iso.slice(0, 10)}`, n);
}

/** Global read limit for GET /api/funnel (T-010). */
export async function checkFunnelReadLimit(db: Db, now = new Date()): Promise<boolean> {
  const minute = now.toISOString().slice(0, 16);
  return take(db, `funnel:${minute}`, 1, RATE_LIMITS.funnelReadsPerMinute, new Date(now.getTime() + 2 * 60_000));
}
