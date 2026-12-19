import { z } from "zod";
import { PERSONA_IDS } from "@/lib/personas/personas";
import { EVENT_CATALOG, EVENT_NAMES, type EventName } from "./catalog";

// Request schema for POST /api/events (SPEC section 5). Flow and step come from the
// catalog; a client value is allowed only if it matches.

export const MAX_BODY_BYTES = 8 * 1024;
export const MAX_EVENTS = 20;

export const anonIdSchema = z.uuid();

const eventSchema = z
  .strictObject({
    name: z.enum(EVENT_NAMES as [EventName, ...EventName[]]),
    sessionId: z.uuid(),
    persona: z.enum(PERSONA_IDS as [string, ...string[]]).nullable().optional(),
    flow: z.string().nullable().optional(),
    step: z.number().int().nullable().optional(),
    props: z.record(z.string(), z.unknown()).optional(),
    clientTs: z.iso.datetime({ offset: true }).nullable().optional(),
    device: z.enum(["mobile", "desktop"]),
  })
  .superRefine((e, ctx) => {
    const d = EVENT_CATALOG[e.name];
    if (e.flow !== undefined && e.flow !== d.flow) ctx.addIssue({ code: "custom", path: ["flow"], message: "flow does not match the catalog" });
    if (e.step !== undefined && e.step !== d.step) ctx.addIssue({ code: "custom", path: ["step"], message: "step does not match the catalog" });
    const p = d.props.safeParse(e.props ?? {});
    if (!p.success) ctx.addIssue({ code: "custom", path: ["props"], message: "props do not match the event" });
  })
  .transform((e) => ({
    name: e.name,
    sessionId: e.sessionId,
    persona: e.persona ?? null,
    flow: EVENT_CATALOG[e.name].flow,
    step: EVENT_CATALOG[e.name].step,
    props: (e.props ?? {}) as Record<string, number | string | boolean>,
    clientTs: e.clientTs ? new Date(e.clientTs) : null,
    device: e.device,
  }));

export const eventsBodySchema = z.strictObject({
  events: z.array(eventSchema).min(1).max(MAX_EVENTS),
});

export type ValidEvent = z.output<typeof eventSchema>;
