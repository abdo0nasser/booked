CREATE EXTENSION IF NOT EXISTS "btree_gist";--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "starts_at" SET DATA TYPE timestamp with time zone USING "starts_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "ends_at" SET DATA TYPE timestamp with time zone USING "ends_at" AT TIME ZONE 'UTC';--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "cancelled_at" SET DATA TYPE timestamp with time zone USING "cancelled_at" AT TIME ZONE 'UTC';--> statement-breakpoint
CREATE INDEX "bookings_customer_id_starts_at_idx" ON "bookings" ("customer_id","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_business_id_starts_at_idx" ON "bookings" ("business_id","starts_at");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlapping_confirmed_staff_time" EXCLUDE USING gist ("staff_id" WITH =, tstzrange("starts_at", "ends_at", '[)') WITH &&) WHERE ("status" = 'confirmed');--> statement-breakpoint
