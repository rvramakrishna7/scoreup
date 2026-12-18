-- Least-privilege app role (SPEC section 4, D-033).
-- Created without LOGIN and without a password, so no secret is ever in the repo. The
-- owner gives it a login once with psql (README, "Database"): ALTER ROLE scoreup_app LOGIN;
-- then \password scoreup_app, so the password never appears as plain SQL text.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scoreup_app') THEN
    CREATE ROLE scoreup_app NOLOGIN;
  END IF;
END
$$;
--> statement-breakpoint
-- No-op on Postgres 15+, where PUBLIC already cannot create in public; safe on older servers.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO scoreup_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE events TO scoreup_app;
--> statement-breakpoint
GRANT USAGE ON SEQUENCE events_id_seq TO scoreup_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE rate_counters TO scoreup_app;
