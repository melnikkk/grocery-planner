DROP INDEX "products_household_name_unique";--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "products_household_name_unique" ON "products" USING btree ("household_id",lower("name")) WHERE "products"."deleted_at" is null;