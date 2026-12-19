import { EVENT_CATALOG, type EventName, type EventProps } from "./catalog";
import { MAX_EVENTS } from "./schema";

// Client tracker (SPEC sections 1 and 5, D-039). Events wait up to 2 s and go in batches of
// at most 20 with fetch keepalive, so a batch also survives leaving the page. Errors are
// never shown; a network error or 5xx is retried once, other statuses never.

export const FLUSH_DELAY_MS = 2000;
export const RETRY_DELAY_MS = 3000;

export type TrackerDeps = {
  fetch: typeof fetch;
  /** Anon id and persona from the store; null until the store is ready. */
  context: () => { anonId: string; persona: string | null } | null;
  sessionId: () => string;
  isMobile: () => boolean;
  now: () => Date;
};

type Queued = Record<string, unknown>;

/** Events without props take no second argument; the others require their props. */
export type PropsArg<N extends EventName> = Record<never, never> extends EventProps<N> ? [props?: EventProps<N>] : [props: EventProps<N>];

export function createTracker(deps: TrackerDeps) {
  let queue: Queued[] = [];
  let anonForQueue: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function send(anonId: string, batch: Queued[], retry: boolean): Promise<void> {
    let status: number | "network";
    try {
      const res = await deps.fetch("/api/events", {
        method: "POST",
        keepalive: true,
        headers: { "content-type": "application/json", "x-scoreup-anon": anonId },
        body: JSON.stringify({ events: batch }),
      });
      status = res.status;
    } catch {
      status = "network";
    }
    if (retry && (status === "network" || status >= 500)) {
      setTimeout(() => void send(anonId, batch, false), RETRY_DELAY_MS);
    }
  }

  async function flush(): Promise<void> {
    if (timer) clearTimeout(timer);
    timer = undefined;
    const sends: Promise<void>[] = [];
    while (queue.length > 0 && anonForQueue) {
      sends.push(send(anonForQueue, queue.slice(0, MAX_EVENTS), true));
      queue = queue.slice(MAX_EVENTS);
    }
    await Promise.all(sends);
  }

  function track<N extends EventName>(name: N, ...args: PropsArg<N>): void {
    try {
      const ctx = deps.context();
      if (!ctx) return;
      const def = EVENT_CATALOG[name];
      const props = (args[0] ?? {}) as Record<string, unknown>;
      if (!def.props.safeParse(props).success) {
        if (process.env.NODE_ENV !== "production") console.warn(`[events] dropped ${name}: props do not match the catalog`);
        return;
      }
      if (anonForQueue && anonForQueue !== ctx.anonId) void flush();
      anonForQueue = ctx.anonId;
      queue.push({
        name,
        sessionId: deps.sessionId(),
        persona: ctx.persona,
        flow: def.flow,
        step: def.step,
        props,
        clientTs: deps.now().toISOString(),
        device: deps.isMobile() ? "mobile" : "desktop",
      });
      if (queue.length >= MAX_EVENTS) void flush();
      else timer ??= setTimeout(() => void flush(), FLUSH_DELAY_MS);
    } catch {
      // Tracking must never break the page.
    }
  }

  return { track, flush };
}
