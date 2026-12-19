import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { logDbError } from "@/lib/db/log";
import { FLOWS } from "@/lib/events/catalog";
import { anonIdSchema } from "@/lib/events/schema";
import { funnelFor } from "@/lib/funnel/definitions";
import { funnelCounts, withDrops } from "@/lib/funnel/query";
import { SAMPLE_FUNNELS } from "@/lib/funnel/sample";
import { checkFunnelReadLimit, cleanupExpired } from "@/lib/ratelimit";

// SPEC section 5. Aggregate counts only. mine=1 reads the anon id from the header, never
// the URL. sample=1 answers from src/lib/funnel/sample.ts without touching the database.

const MAX_DAYS = 90;
const DEFAULT_DAYS = 30;

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

// From 2020 (no events can be older) to tomorrow; Postgres cannot store years like 0000.
const day = z.iso.date().refine((d) => d >= "2020-01-01" && d <= addDays(istToday(), 1), "date out of range");

const querySchema = z
  .strictObject({
    flow: z.enum(FLOWS).default("review"),
    from: day.optional(),
    to: day.optional(),
    mine: z.enum(["0", "1"]).default("0"),
    sample: z.enum(["0", "1"]).default("0"),
  })
  .transform((q, ctx) => {
    const to = q.to ?? istToday();
    const from = q.from ?? addDays(to, -(DEFAULT_DAYS - 1));
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
    if (days < 1 || days > MAX_DAYS) {
      ctx.addIssue({ code: "custom", message: "range must be 1 to 90 days, from before to" });
      return z.NEVER;
    }
    return { flow: q.flow, from, to, mine: q.mine === "1", sample: q.sample === "1" };
  });

function istToday(): string {
  return new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

function addDays(d: string, n: number): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export async function GET(req: Request): Promise<Response> {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) return json(400, { error: "invalid" });
  const q = parsed.data;

  let anonId: string | undefined;
  if (q.mine) {
    const anon = anonIdSchema.safeParse(req.headers.get("x-scoreup-anon"));
    if (!anon.success) return json(400, { error: "invalid" });
    anonId = anon.data;
  }

  const base = { flow: q.flow, from: q.from, to: q.to };

  // Sample data is the same for everyone, so mine does not change it (the page turns
  // "Only my session" off while "Sample data" is on).
  if (q.sample) {
    const def = funnelFor(q.flow);
    const steps = withDrops(def.steps.map((s, i) => ({ name: s.name, label: s.label, users: SAMPLE_FUNNELS[q.flow][i] })));
    return json(200, { ...base, sample: true, steps });
  }

  try {
    const db = await getDb();
    if (!db) return json(503, { error: "unavailable" });
    await cleanupExpired(db, new Date());
    if (!(await checkFunnelReadLimit(db))) return json(429, { error: "rate_limited" });
    const r = await funnelCounts(db, { flow: q.flow, from: q.from, to: q.to, anonId });
    return json(200, { ...base, sample: false, steps: r.steps });
  } catch (e) {
    logDbError("funnel", e);
    return json(503, { error: "unavailable" });
  }
}
