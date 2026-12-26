ALTER TABLE "list_items" DROP CONSTRAINT "list_items_extra_fields";--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "is_extra" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "extra_g" numeric(18, 3);--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "extra_ml" numeric(18, 3);--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "extra_pcs" numeric(18, 3);--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_extra_amounts" CHECK ("list_items"."is_extra" or num_nonnulls("list_items"."extra_g", "list_items"."extra_ml", "list_items"."extra_pcs") = 0);--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_one_off_fields" CHECK ("list_items"."product_id" is not null or ("list_items"."status" <> 'at_home' and "list_items"."is_needed" and not "list_items"."is_extra" and num_nonnulls("list_items"."need_g", "list_items"."need_ml", "list_items"."need_pcs", "list_items"."covered_g", "list_items"."covered_ml", "list_items"."covered_pcs", "list_items"."brand_note", "list_items"."pack_amount", "list_items"."pack_unit") = 0));