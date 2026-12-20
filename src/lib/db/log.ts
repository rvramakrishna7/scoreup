// B-009: database errors are logged so the cause can be read, without leaking secrets.
// For the error and each cause (drizzle wraps the driver's error in `cause`): name, code
// when present, and the message with connection strings, hosts, IP addresses, users,
// passwords and query parameters masked. One line per caught error.

const MAX_DEPTH = 4;
const MASK = "***";

/** Parts of the configured DATABASE_URL (user, password, host, endpoint id) to mask anywhere. */
function configuredSecrets(): string[] {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return [];
  try {
    const u = new URL(raw);
    const host = u.hostname;
    return [raw, decodeURIComponent(u.password), decodeURIComponent(u.username), host, host.split(".")[0]].filter((s) => s.length >= 4);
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
      // "for user "x"" and similar quoted role names
      .replace(/\b(user|role)\s+"[^"]*"/gi, (_m, k: string) => `${k} "${MASK}"`)
      // host names and IP addresses (with an optional port)
      .replace(/\b(?:[a-z0-9-]+\.)+(?:tech|com|net|io|build|app|cloud|org|internal|local)\b(?::\d+)?/gi, MASK)
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, MASK)
      .replace(/\s+/g, " ")
      .trim()
  );
}

function describeOne(e: unknown): string {
  if (e instanceof Error || (typeof e === "object" && e !== null && "message" in e)) {
    const err = e as { name?: unknown; message?: unknown; code?: unknown };
    const name = typeof err.name === "string" && err.name ? err.name : "Error";
    const code = typeof err.code === "string" || typeof err.code === "number" ? ` [${err.code}]` : "";
    return `${name}${code}: ${maskSecrets(String(err.message ?? ""))}`;
  }
  if (e === null || e === undefined) return "unknown: none";
  return `${typeof e}: ${maskSecrets(String(e))}`;
}

/** The error and its causes as one masked, readable line. */
export function describeDbError(e: unknown): string {
  const parts: string[] = [];
  const seen = new Set<unknown>();
  let cur: unknown = e;
  for (let depth = 0; depth < MAX_DEPTH; depth++) {
    parts.push(describeOne(cur));
    seen.add(cur);
    const next = typeof cur === "object" && cur !== null ? (cur as { cause?: unknown }).cause : undefined;
    if (next === undefined || seen.has(next)) break;
    cur = next;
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
