ALTER TABLE "inspect"."Trace" ADD COLUMN "parent" uuid;--> statement-breakpoint
ALTER TABLE "bank"."WebhookDelivery" ADD COLUMN "traceSession" uuid;