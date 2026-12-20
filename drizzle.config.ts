import { defineConfig } from "drizzle-kit";

// `npm run db:generate` writes SQL migrations to drizzle/. Migrations are additive in v1
// (SPEC section 12). Applying them: `npm run db:migrate` (src/lib/db/migrate.mts).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
});
