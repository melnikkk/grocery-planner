CREATE TYPE "public"."line_status" AS ENUM('open', 'taken', 'at_home');--> statement-breakpoint
ALTER TABLE "list_items" ALTER COLUMN "product_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "custom_amount" numeric(12, 3);--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "custom_unit" "unit";--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "status" "line_status" DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_name_not_blank" CHECK (btrim("list_items"."name") <> '');--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_custom_amount_positive" CHECK ("list_items"."custom_amount" > 0);--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_custom_quantity_complete" CHECK (("list_items"."custom_amount" is null) = ("list_items"."custom_unit" is null));--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_extra_fields" CHECK ("list_items"."product_id" is not null or ("list_items"."status" <> 'at_home' and num_nonnulls("list_items"."need_g", "list_items"."need_ml", "list_items"."need_pcs", "list_items"."brand_note", "list_items"."pack_amount", "list_items"."pack_unit") = 0));