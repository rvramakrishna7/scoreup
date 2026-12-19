import { sql, type SQL } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import type { Flow } from "@/lib/events/catalog";
import { funnelFor } from "./definitions";

// Ordered funnel (SPEC section 5): t1 = first time of step 1 in the range; tN = first time
// of step N after t(N-1), before the range ends. One query, one join per step.
// Dates are IST calendar days (D-041): from 00:00 IST on `from` to 00:00 IST after `to`.

export type FunnelQuery = { flow: Flow; from: string; to: string; anonId?: string };
export type FunnelStepCount = { name: string; label: string; users: number; dropPct: number };
export type FunnelResult = { steps: FunnelStepCount[] };

export function istDayStart(day: string): Date {
  return new Date(`${day}T00:00:00+05:30`);
}

/** Whole-number percent of users lost from the previous step (0 for step 1 or no users). */
export function withDrops(steps: { name: string; label: string; users: number }[]): FunnelStepCount[] {
  return steps.map((s, i) => {
    const prev = i === 0 ? 0 : steps[i - 1].users;
    const dropPct = prev > 0 ? Math.round(((prev - s.users) / prev) * 100) : 0;
    return { ...s, dropPct };
  });
}

function rowsOf<T>(r: unknown): T[] {
  return Array.isArray(r) ? (r as T[]) : ((r as { rows: T[] }).rows ?? []);
}

export async function funnelCounts(db: Db, q: FunnelQuery): Promise<FunnelResult> {
  const def = funnelFor(q.flow);
  const start = istDayStart(q.from).toISOString();
  const endDay = new Date(istDayStart(q.to).getTime() + 86_400_000).toISOString();
  const mine = q.anonId ? sql` and anon_id = ${q.anonId}` : sql``;

  const ctes: SQL[] = def.steps.map((step, i) =>
    i === 0
      ? sql`s0 as (
          select anon_id, min(created_at) as t from events
          where name = ${step.name} and created_at >= ${start} and created_at < ${endDay}${mine}
          group by anon_id)`
      : sql`${sql.raw(`s${i}`)} as (
          select p.anon_id, min(e.created_at) as t
          from ${sql.raw(`s${i - 1}`)} p join events e
            on e.anon_id = p.anon_id and e.name = ${step.name} and e.created_at > p.t and e.created_at < ${endDay}
          group by p.anon_id)`,
  );
  const counts = def.steps.map((_, i) => sql`(select count(*)::int from ${sql.raw(`s${i}`)}) as ${sql.raw(`c${i}`)}`);
  const rows = rowsOf<Record<string, number>>(
    await db.execute(sql`with ${sql.join(ctes, sql`, `)} select ${sql.join(counts, sql`, `)}`),
  );
  const row = rows[0] ?? {};
  return {
    steps: withDrops(def.steps.map((s, i) => ({ name: s.name, label: s.label, users: Number(row[`c${i}`] ?? 0) }))),
  };
}
