// `npm run db:migrate`: applies drizzle/ migrations to Neon as the owner role.
// Run only from a developer machine with DATABASE_URL_MIGRATE in .env.local (SPEC section 4).
// Node 24 runs this TypeScript file directly (type stripping), so imports stay plain.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

const url = process.env.DATABASE_URL_MIGRATE?.trim();
if (!url || !/^postgres(ql)?:\/\//.test(url)) {
  console.error("Set DATABASE_URL_MIGRATE (owner role, postgres:// URL) in .env.local. Nothing was changed.");
  process.exit(1);
}

await migrate(drizzle(neon(url)), { migrationsFolder: "drizzle" });
console.log("Migrations applied.");
