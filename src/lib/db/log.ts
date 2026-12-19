/** Logs only the error class and Postgres code: never the message, which can hold a URL. */
export function logDbError(where: string, e: unknown): void {
  const err = e as { name?: unknown; code?: unknown } | null;
  console.error(`${where}: db error`, String(err?.name ?? "unknown"), String(err?.code ?? "none"));
}
