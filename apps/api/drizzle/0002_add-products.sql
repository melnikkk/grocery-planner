CREATE TYPE "public"."unit" AS ENUM('g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'pcs');--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"name" text NOT NULL,
	"unit" "unit" NOT NULL,
	"store_id" uuid,
	"buy_fresh" boolean DEFAULT false NOT NULL,
	"pack_amount" numeric(12, 3),
	"pack_unit" "unit",
	"brand_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_name_not_blank" CHECK (btrim("products"."name") <> ''),
	CONSTRAINT "products_pack_amount_positive" CHECK ("products"."pack_amount" > 0),
	CONSTRAINT "products_pack_complete" CHECK (("products"."pack_amount" is null) = ("products"."pack_unit" is null))
);
--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "products_household_name_unique" ON "products" USING btree ("household_id",lower("name"));--> statement-breakpoint
CREATE INDEX "products_store_id_idx" ON "products" USING btree ("store_id");