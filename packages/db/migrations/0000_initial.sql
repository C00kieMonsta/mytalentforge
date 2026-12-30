CREATE TABLE "brands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	CONSTRAINT "brand_name_per_creator" UNIQUE("user_id","name_key"),
	CONSTRAINT "brand_creator_id" UNIQUE("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "deals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"brand_id" uuid,
	"brand_name" text,
	"original_text" text NOT NULL,
	"channel" text NOT NULL,
	"status" text DEFAULT 'analyzed' NOT NULL,
	"offer" jsonb,
	"deliverables" jsonb NOT NULL,
	"risks" jsonb NOT NULL,
	"estimate_cents" integer NOT NULL,
	"agreed_cents" integer,
	"source" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deal_request_per_creator" UNIQUE("user_id","request_id"),
	CONSTRAINT "valid_deal_status" CHECK ("deals"."status" in ('analyzed', 'negotiating', 'won', 'passed')),
	CONSTRAINT "valid_deal_amounts" CHECK ("deals"."estimate_cents" > 0 and (("deals"."status" = 'won' and "deals"."agreed_cents" is not null and "deals"."agreed_cents" > 0) or ("deals"."status" <> 'won' and "deals"."agreed_cents" is null)))
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"niche" text DEFAULT '' NOT NULL,
	"platform" text DEFAULT 'Instagram' NOT NULL,
	"followers" integer DEFAULT 0 NOT NULL,
	"engagement" double precision DEFAULT 0 NOT NULL,
	"floor_cents" integer DEFAULT 0 NOT NULL,
	"strategy" integer DEFAULT 50 NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"has_used_free_analysis" boolean DEFAULT false NOT NULL,
	"stripe_customer_id" text,
	"stripe_checkout_session_id" text,
	CONSTRAINT "profiles_stripe_customer_id_unique" UNIQUE("stripe_customer_id"),
	CONSTRAINT "valid_plan" CHECK ("profiles"."plan" in ('free', 'lite')),
	CONSTRAINT "valid_profile_rates" CHECK ("profiles"."followers" >= 0 and "profiles"."engagement" between 0 and 100 and "profiles"."floor_cents" >= 0 and "profiles"."strategy" between 0 and 100)
);
--> statement-breakpoint
ALTER TABLE "brands" ADD CONSTRAINT "brands_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deal_brand_creator" FOREIGN KEY ("user_id","brand_id") REFERENCES "public"."brands"("user_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deal_creator_recent" ON "deals" USING btree ("user_id","created_at" DESC NULLS LAST,"id");