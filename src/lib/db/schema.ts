import { sql } from "drizzle-orm";
import { bigserial, check, index, integer, jsonb, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";

// SPEC section 4. No IP address, no user agent string, no free text: `props` holds only
// numbers and enums, checked per event name by Zod before insert (T-008).

export const events = pgTable(
  "events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    anonId: uuid("anon_id").notNull(),
    sessionId: uuid("session_id").notNull(),
    name: text("name").notNull(),
    flow: text("flow"),
    step: smallint("step"),
    persona: text("persona"),
    props: jsonb("props").$type<Record<string, number | string | boolean>>().notNull().default({}),
    device: text("device", { enum: ["mobile", "desktop"] }).notNull(),
    clientTs: timestamp("client_ts", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("events_name_created").on(t.name, t.createdAt),
    index("events_anon_created").on(t.anonId, t.createdAt),
    check("events_device_check", sql`${t.device} in ('mobile', 'desktop')`),
  ],
);

export const rateCounters = pgTable("rate_counters", {
  /** 'anon:<uuid>:<yyyy-mm-ddThh:mm>' or 'global:<yyyy-mm-dd>' */
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export type EventRow = typeof events.$inferSelect;
export type NewEventRow = typeof events.$inferInsert;
