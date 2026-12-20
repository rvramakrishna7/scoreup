import { z } from "zod";
import { PERSONA_IDS } from "@/lib/personas/personas";
import { EVENT_CATALOG, EVENT_NAMES, type EventName } from "./catalog";

// Request schema for POST /api/events (SPEC section 5). Flow and step come from the
// catalog; a client value is allowed only if it matches.

export const MAX_BODY_BYTES = 8 * 1024;
export const MAX_EVENTS = 20;

export const anonIdSchema = z.uuid();

// Postgres refuses some ISO dates Zod accepts (year 0000); clocks far off are not useful.
const EARLIEST_CLIENT_TS = Date.UTC(2020, 0, 1);
const clientTsSchema = z.iso
  .datetime({ offset: true })
  .refine((s) => {
    const t = Date.parse(s);
    return t >= EARLIEST_CLIENT_TS && t <= Date.now() + 86_400_000;
  }, "clientTs is out of range");

const eventSchema = z
  .strictObject({
    name: z.enum(EVENT_NAMES as [EventName, ...EventName[]]),
    sessionId: z.uuid(),
    persona: z.enum(PERSONA_IDS as [string, ...string[]]).nullable().optional(),
    flow: z.string().nullable().optional(),
    step: z.number().int().nullable().optional(),
    props: z.record(z.string(), z.unknown()).optional(),
    clientTs: clientTsSchema.nullable().optional(),
    device: z.enum(["mobile", "desktop"]),
  })
  .superRefine((e, ctx) => {
    const d = EVENT_CATALOG[e.name];
    if (e.flow !== undefined && e.flow !== d.flow) ctx.addIssue({ code: "custom", path: ["flow"], message: "flow does not match the catalog" });
    if (e.step !== undefined && e.step !== d.step) ctx.addIssue({ code: "custom", path: ["step"], message: "step does not match the catalog" });
  })
  .transform((e, ctx) => {
    // The stored props are the parsed result, so any later transform in the catalog applies.
    const p = EVENT_CATALOG[e.name].props.safeParse(e.props ?? {});
    if (!p.success) {
      ctx.addIssue({ code: "custom", path: ["props"], message: "props do not match the event" });
      return z.NEVER;
    }
    return {
      name: e.name,
      sessionId: e.sessionId,
      persona: e.persona ?? null,
      flow: EVENT_CATALOG[e.name].flow,
      step: EVENT_CATALOG[e.name].step,
      props: p.data as Record<string, number | string | boolean>,
      clientTs: e.clientTs ? new Date(e.clientTs) : null,
      device: e.device,
    };
  });

export const eventsBodySchema = z.strictObject({
  events: z.array(eventSchema).min(1).max(MAX_EVENTS),
});

export type ValidEvent = z.output<typeof eventSchema>;
