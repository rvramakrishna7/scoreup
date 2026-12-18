-- Least-privilege app role (SPEC section 4, D-033).
-- Created without LOGIN and without a password, so no secret is ever in the repo. The
-- owner gives it a login once on Neon (README, "Database"):
--   ALTER ROLE scoreup_app WITH LOGIN PASSWORD '<generated secret>';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'scoreup_app') THEN
    CREATE ROLE scoreup_app NOLOGIN;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO scoreup_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE events TO scoreup_app;
--> statement-breakpoint
GRANT USAGE ON SEQUENCE events_id_seq TO scoreup_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE rate_counters TO scoreup_app;
