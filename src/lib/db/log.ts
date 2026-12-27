// B-009: database errors are logged so the cause can be read, without leaking secrets or user data.
// One line per caught error: for the error and each error under it (drizzle wraps the driver's
// error in `cause`; Neon keeps a network failure in `sourceError`, and fetch keeps undici's error
// with its code, such as ENOTFOUND, in `cause`; an AggregateError keeps its errors in `errors`),
// the name, the code when present, Neon's severity and routine, and the message with connection
// strings, hosts, IP addresses, users, passwords, query parameters and quoted values masked.
// Neon's `detail`, `where` and `internalQuery` are never logged: they can hold row values.

const MAX_PARTS = 6;
const MASK = "***";

/** Parts of the configured DATABASE_URL (user, password, host, endpoint id) to mask anywhere. */
function configuredSecrets(): string[] {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return [];
  try {
    const u = new URL(raw);
    const host = u.hostname;
    const endpoint = host.split(".")[0];
    return [raw, decodeURIComponent(u.password), decodeURIComponent(u.username), host, endpoint, endpoint.replace(/-pooler$/, "")]
      .filter((s) => s.length >= 4)
      .sort((a, b) => b.length - a.length);
  } catch {
    return [raw];
  }
}

export function maskSecrets(text: string): string {
  let out = text;
  for (const s of configuredSecrets()) out = out.split(s).join(MASK);
  return (
    out
      // drizzle appends the query parameters (user data) after "params:"
      .replace(/\n?params:[\s\S]*$/, "")
      // connection strings and any other URL (pglite://memory holds no secret)
      .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>)]+/gi, (m) => (m === "pglite://memory" ? m : MASK))
      // key=value or key: value for secrets and identities
      .replace(/\b(password|passwd|pwd|user|username|host|hostname)(\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s,;)]+)/gi, (_m, k: string, sep: string) => `${k}${sep}${MASK}`)
      // quoted role, user and database names
      .replace(/\b(user|role|database)\s+("[^"]*"|'[^']*')/gi, (_m, k: string) => `${k} "${MASK}"`)
      // values Postgres quotes in its messages (invalid input syntax for type uuid: "...")
      .replace(/:\s*("[^"]*"|'[^']*')/g, `: "${MASK}"`)
      // host names: three or more labels, a Neon endpoint id, or two labels with a common TLD
      .replace(/\b(?:[a-z0-9-]+\.){2,}[a-z]{2,}\b(?::\d+)?/gi, MASK)
      .replace(/\bep-[a-z0-9-]+/gi, MASK)
      .replace(/\b[a-z0-9-]+\.(?:tech|com|net|io|build|app|cloud|org|internal|local|dev|co|in|xyz)\b(?::\d+)?/gi, MASK)
      .replace(/\blocalhost(?::\d+)?\b/gi, MASK)
      // IPv4 and IPv6 addresses (with an optional port); times like 17:11:05 are kept
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, MASK)
      .replace(/(?<![\w:])(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(?![\w:])/gi, (m) => (/[a-f]|::/i.test(m) ? MASK : m))
      .replace(/\s+/g, " ")
      .trim()
  );
}

type ErrLike = {
  name?: unknown;
  message?: unknown;
  code?: unknown;
  severity?: unknown;
  routine?: unknown;
  cause?: unknown;
  sourceError?: unknown;
  errors?: unknown;
};

const safeWord = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_]{1,40}$/.test(v) ? v : undefined);

function describeOne(e: unknown): string {
  if (typeof e === "object" && e !== null && "message" in e) {
    const err = e as ErrLike;
    const name = typeof err.name === "string" && err.name ? err.name : "Error";
    const code = (typeof err.code === "string" && err.code) || typeof err.code === "number" ? ` [${err.code}]` : "";
    const extra = [safeWord(err.severity), safeWord(err.routine)].filter(Boolean).join(", ");
    const message = maskSecrets(String(err.message ?? ""));
    return `${name}${code}${extra ? ` (${extra})` : ""}${message ? `: ${message}` : ""}`;
  }
  if (e === null || e === undefined) return "unknown: none";
  return `${typeof e}: ${maskSecrets(String(e))}`;
}

/** The errors under this one: its cause, Neon's sourceError, and the first two of an AggregateError. */
function inner(e: unknown): unknown[] {
  if (typeof e !== "object" || e === null) return [];
  const err = e as ErrLike;
  const list: unknown[] = [];
  if (err.cause !== undefined) list.push(err.cause);
  if (err.sourceError !== undefined) list.push(err.sourceError);
  if (Array.isArray(err.errors)) list.push(...err.errors.slice(0, 2));
  return list;
}

/** The error and the errors under it as one masked, readable line. */
export function describeDbError(e: unknown): string {
  const parts: string[] = [];
  const seen = new Set<unknown>();
  const queue: unknown[] = [e];
  while (queue.length && parts.length < MAX_PARTS) {
    const cur = queue.shift();
    if (seen.has(cur)) continue;
    seen.add(cur);
    parts.push(describeOne(cur));
    queue.push(...inner(cur));
  }
  return parts.join(" | cause ");
}

export function logDbError(where: string, e: unknown): void {
  console.error(`${where}: db error ${describeDbError(e)}`);
}

/** B-009: a 503 because no database is configured (no DATABASE_URL) is logged too. */
export function logDbMissing(where: string): void {
  console.error(`${where}: db not configured (DATABASE_URL is not set for this environment)`);
}
