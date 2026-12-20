import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/lib/db/client";
import { logDbError, logDbMissing } from "@/lib/db/log";

// SPEC section 5. Runs at request time (connection()), never prerendered at build.
// Used before the demo and to measure the Neon cold start. No error detail is returned.

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function GET(): Promise<Response> {
  await connection();
  try {
    const db = await getDb();
    if (!db) {
      logDbMissing("health");
      return json(503, { ok: false, db: "down" });
    }
    const start = performance.now();
    await db.execute(sql`select 1`);
    return json(200, { ok: true, db: "up", ms: Math.round(performance.now() - start) });
  } catch (e) {
    logDbError("health", e);
    return json(503, { ok: false, db: "down" });
  }
}
