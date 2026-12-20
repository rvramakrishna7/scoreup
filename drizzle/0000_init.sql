CREATE TABLE "events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"anon_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"name" text NOT NULL,
	"flow" text,
	"step" smallint,
	"persona" text,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"device" text NOT NULL,
	"client_ts" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_device_check" CHECK ("events"."device" in ('mobile', 'desktop'))
);
--> statement-breakpoint
CREATE TABLE "rate_counters" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "events_name_created" ON "events" USING btree ("name","created_at");--> statement-breakpoint
CREATE INDEX "events_anon_created" ON "events" USING btree ("anon_id","created_at");