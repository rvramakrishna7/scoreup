import { getDb } from "@/lib/db/client";
import { logDbError, logDbMissing } from "@/lib/db/log";
import { events } from "@/lib/db/schema";
import { anonIdSchema, eventsBodySchema, MAX_BODY_BYTES } from "@/lib/events/schema";
import { checkEventLimits, cleanupExpired, releaseEventLimits } from "@/lib/ratelimit";

// SPEC section 5. Order: size → JSON → Zod → rate limit → insert.
// Errors carry no detail: the client never shows them and retries at most once.

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** Reads at most max bytes; returns null when the body is larger. */
async function readCapped(req: Request, max: number): Promise<string | null> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function POST(req: Request): Promise<Response> {
  let text: string | null;
  try {
    text = await readCapped(req, MAX_BODY_BYTES);
  } catch {
    return json(400, { error: "invalid" }); // the client aborted or the stream failed
  }
  if (text === null) return json(413, { error: "too_large" });

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return json(400, { error: "invalid" });
  }

  const anon = anonIdSchema.safeParse(req.headers.get("x-scoreup-anon"));
  const body = eventsBodySchema.safeParse(data);
  if (!anon.success || !body.success) return json(400, { error: "invalid" });

  const n = body.data.events.length;
  const now = new Date();
  let db;
  try {
    db = await getDb();
    if (!db) {
      logDbMissing("events");
      return json(503, { error: "unavailable" });
    }
    await cleanupExpired(db, now);
    const limit = await checkEventLimits(db, anon.data, n, now);
    if (!limit.ok) return json(429, { error: "rate_limited" });
  } catch (e) {
    logDbError("events", e);
    return json(503, { error: "unavailable" });
  }
  try {
    await db.insert(events).values(body.data.events.map((e) => ({ ...e, anonId: anon.data })));
    return json(202, { accepted: n });
  } catch (e) {
    logDbError("events", e);
    await releaseEventLimits(db, anon.data, n, now).catch(() => {});
    return json(503, { error: "unavailable" });
  }
}
