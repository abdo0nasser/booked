CREATE TYPE "time_off_reason" AS ENUM('sick', 'vacation', 'personal');--> statement-breakpoint
CREATE TYPE "booking_status" AS ENUM('confirmed', 'completed', 'cancelled', 'no_show');--> statement-breakpoint
CREATE TABLE "auth_identities" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "auth_identities_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"provider" text NOT NULL,
	"provider_user_id" text NOT NULL,
	"password_hash" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_login_at" timestamp,
	CONSTRAINT "auth_identities_provider_subject_uq" UNIQUE("provider","provider_user_id"),
	CONSTRAINT "auth_identities_user_provider_uq" UNIQUE("user_id","provider"),
	CONSTRAINT "auth_identities_password_hash_chk" CHECK (("provider" = 'password') = ("password_hash" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"first_name" varchar(32) NOT NULL,
	"last_name" varchar(32) NOT NULL,
	"username" varchar(32) NOT NULL UNIQUE,
	"email" varchar(255) NOT NULL UNIQUE,
	"email_verified_at" timestamp,
	"avatar_url" varchar(255),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_lchk" CHECK ("email" = lower("email"))
);
--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "businesses_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" varchar(256) NOT NULL,
	"handle" varchar(256) NOT NULL UNIQUE,
	"address" varchar(256) NOT NULL,
	"email" varchar(256),
	"phone" varchar(16),
	"description" varchar(512),
	"is_active" boolean DEFAULT true NOT NULL,
	"cancellation_notice_in_minutes" smallint NOT NULL,
	"owner_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"timezone" varchar(64) DEFAULT 'Africa/Cairo' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "businesses_cancellation_notice_nonnegative" CHECK ("cancellation_notice_in_minutes" >= 0)
);
--> statement-breakpoint
CREATE TABLE "services" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "services_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"business_id" integer NOT NULL,
	"name" varchar(64) NOT NULL,
	"description" varchar(512) NOT NULL,
	"price" integer NOT NULL,
	"duration_in_minutes" smallint NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "services_business_id_id_unique" UNIQUE("business_id","id"),
	CONSTRAINT "services_business_id_name_unique" UNIQUE("business_id","name"),
	CONSTRAINT "service_price_nonnegative" CHECK ("price" >= 0),
	CONSTRAINT "service_duration_in_minutes_nonnegative" CHECK ("duration_in_minutes" >= 0)
);
--> statement-breakpoint
CREATE TABLE "staff_members" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "staff_members_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"business_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"display_name" varchar(256) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "staff_business_id_id_unique" UNIQUE("business_id","id")
);
--> statement-breakpoint
CREATE TABLE "staff_services" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "staff_services_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"service_id" integer NOT NULL,
	"staff_id" integer NOT NULL,
	"business_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "working_hours" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "working_hours_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"staff_id" integer NOT NULL,
	"weekday" smallint NOT NULL,
	"start_minute" smallint NOT NULL,
	"duration_minutes" smallint NOT NULL,
	CONSTRAINT "working_hours_staff_id_id_unique" UNIQUE("staff_id","id"),
	CONSTRAINT "working_hours_weekday_between_0_and_6" CHECK ("weekday" >= 0 AND "weekday" <= 6),
	CONSTRAINT "working_hours_start_minute_range" CHECK ("start_minute" >= 0 AND "start_minute" < 1440),
	CONSTRAINT "working_hours_duration_positive" CHECK ("duration_minutes" > 0),
	CONSTRAINT "working_hours_duration_at_most_one_day" CHECK ("duration_minutes" <= 1440),
	CONSTRAINT "working_hours_end_within_next_day" CHECK ("start_minute" + "duration_minutes" <= 2880)
);
--> statement-breakpoint
CREATE TABLE "time_off" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "time_off_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"staff_id" integer NOT NULL,
	"working_hours_id" integer NOT NULL,
	"reason" "time_off_reason" DEFAULT 'vacation'::"time_off_reason" NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "time_off_ends_after_starting" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bookings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"customer_id" integer NOT NULL,
	"business_id" integer NOT NULL,
	"staff_id" integer NOT NULL,
	"service_id" integer NOT NULL,
	"starts_at" timestamp NOT NULL,
	"ends_at" timestamp NOT NULL,
	"price" integer NOT NULL,
	"customer_notes" varchar(512),
	"cancelled_at" timestamp,
	"cancellation_reason" varchar(512),
	"created_at" timestamp DEFAULT now() NOT NULL,
	"status" "booking_status" DEFAULT 'confirmed'::"booking_status" NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "booking_price_nonnegative" CHECK ("price" >= 0),
	CONSTRAINT "booking_ends_after_starting" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE INDEX "businesses_owner_id_idx" ON "businesses" ("owner_id");--> statement-breakpoint
CREATE INDEX "businesses_email_lower_uidx" ON "businesses" (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "staff_business_id_user_id_idx" ON "staff_members" ("business_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_services_staff_id_service_id_idx" ON "staff_services" ("staff_id","service_id");--> statement-breakpoint
CREATE INDEX "working_hours_staff_id_idx" ON "working_hours" ("staff_id");--> statement-breakpoint
CREATE INDEX "time_off_staff_id_starts_at_idx" ON "time_off" ("staff_id","starts_at");--> statement-breakpoint
CREATE INDEX "time_off_working_hours_id_idx" ON "time_off" ("working_hours_id");--> statement-breakpoint
CREATE INDEX "bookings_staff_id_starts_at_idx" ON "bookings" ("staff_id","starts_at");--> statement-breakpoint
ALTER TABLE "auth_identities" ADD CONSTRAINT "auth_identities_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_owner_id_users_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id");--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id");--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_service_id_services_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id");--> statement-breakpoint
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_staff_id_staff_members_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff_members"("id");--> statement-breakpoint
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id");--> statement-breakpoint
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_business_staff_fk" FOREIGN KEY ("business_id","staff_id") REFERENCES "staff_members"("business_id","id");--> statement-breakpoint
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_business_service_fk" FOREIGN KEY ("business_id","service_id") REFERENCES "services"("business_id","id");--> statement-breakpoint
ALTER TABLE "working_hours" ADD CONSTRAINT "working_hours_staff_id_staff_members_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff_members"("id");--> statement-breakpoint
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_staff_id_staff_members_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff_members"("id");--> statement-breakpoint
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_staff_working_hours_fk" FOREIGN KEY ("staff_id","working_hours_id") REFERENCES "working_hours"("staff_id","id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_customer_id_users_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_staff_id_staff_members_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff_members"("id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_service_id_services_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_business_staff_fk" FOREIGN KEY ("business_id","staff_id") REFERENCES "staff_members"("business_id","id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_business_service_fk" FOREIGN KEY ("business_id","service_id") REFERENCES "services"("business_id","id");