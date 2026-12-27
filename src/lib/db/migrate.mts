// `npm run db:migrate`: applies drizzle/ migrations to Neon as the owner role.
// Run only from a developer machine with DATABASE_URL_MIGRATE in .env.local (SPEC section 4).
// Uses a WebSocket Pool so all pending migrations run in one transaction: a failure
// rolls everything back and the command can simply be run again (CREATE ROLE and GRANT
// are transactional). Never prints the connection string.
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

function redact(text: string, url: string): string {
  return text.split(url).join("<DATABASE_URL_MIGRATE>").replace(/postgres(ql)?:\/\/\S+/g, "<postgres URL>");
}

const url = process.env.DATABASE_URL_MIGRATE?.trim() ?? "";
let valid = false;
try {
  valid = /^postgres(ql)?:$/.test(new URL(url).protocol);
} catch {
  valid = false;
}
if (!valid) {
  console.error("Set DATABASE_URL_MIGRATE (owner role, a valid postgres:// URL) in .env.local. Nothing was changed.");
  process.exit(1);
}

neonConfig.webSocketConstructor = WebSocket; // Node 24 has a global WebSocket
const pool = new Pool({ connectionString: url });
try {
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  console.log("Migrations applied.");
} catch (e) {
  const msg = e instanceof Error ? e.message : String(e);
  console.error(`Migration failed and was rolled back: ${redact(msg, url)}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
