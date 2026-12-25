CREATE SCHEMA "inspect";
--> statement-breakpoint
CREATE TABLE "inspect"."Trace" (
	"id" serial PRIMARY KEY NOT NULL,
	"session" uuid NOT NULL,
	"app" text NOT NULL,
	"kind" text NOT NULL,
	"startedAt" timestamp (3) NOT NULL,
	"root" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX "Trace_session_id_idx" ON "inspect"."Trace" USING btree ("session","id");--> statement-breakpoint
CREATE INDEX "Trace_startedAt_idx" ON "inspect"."Trace" USING btree ("startedAt");