ALTER TABLE "list_items" DROP CONSTRAINT "list_items_extra_fields";--> statement-breakpoint
DROP INDEX "list_items_menu_product_unique";--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "covered_g" numeric(18, 3);--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "covered_ml" numeric(18, 3);--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "covered_pcs" numeric(18, 3);--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "is_needed" boolean DEFAULT true NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "list_items_menu_product_open_unique" ON "list_items" USING btree ("menu_id","product_id") WHERE "list_items"."status" = 'open';--> statement-breakpoint
CREATE INDEX "list_items_menu_id_idx" ON "list_items" USING btree ("menu_id");--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_open_uncovered" CHECK ("list_items"."status" <> 'open' or num_nonnulls("list_items"."covered_g", "list_items"."covered_ml", "list_items"."covered_pcs") = 0);--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_extra_fields" CHECK ("list_items"."product_id" is not null or ("list_items"."status" <> 'at_home' and "list_items"."is_needed" and num_nonnulls("list_items"."need_g", "list_items"."need_ml", "list_items"."need_pcs", "list_items"."covered_g", "list_items"."covered_ml", "list_items"."covered_pcs", "list_items"."brand_note", "list_items"."pack_amount", "list_items"."pack_unit") = 0));--> statement-breakpoint
-- Lines already taken or at home cover what they would if they were ticked now.
UPDATE "list_items" SET
	"covered_g" = greatest("list_items"."need_g", "amounts"."custom_g", "amounts"."bought_g"),
	"covered_ml" = greatest("list_items"."need_ml", "amounts"."custom_ml", "amounts"."bought_ml"),
	"covered_pcs" = CASE WHEN "list_items"."status" = 'taken'
		THEN ceil(greatest("list_items"."need_pcs", "amounts"."custom_pcs", "amounts"."bought_pcs"))
		ELSE greatest("list_items"."need_pcs", "amounts"."custom_pcs")
	END
FROM (
	SELECT
		"id", "custom_g", "custom_ml", "custom_pcs",
		-- Only a taken line counts its packs, which are those of the edited amount if there is one.
		CASE WHEN "status" = 'taken' AND "pack_unit" IN ('g', 'kg')
			THEN ceil(CASE WHEN "custom_amount" IS NULL THEN "need_g" ELSE "custom_g" END / "pack_size") * "pack_size"
		END AS "bought_g",
		CASE WHEN "status" = 'taken' AND "pack_unit" IN ('ml', 'l', 'tsp', 'tbsp')
			THEN ceil(CASE WHEN "custom_amount" IS NULL THEN "need_ml" ELSE "custom_ml" END / "pack_size") * "pack_size"
		END AS "bought_ml",
		CASE WHEN "status" = 'taken' AND "pack_unit" = 'pcs'
			THEN ceil(ceil(CASE WHEN "custom_amount" IS NULL THEN "need_pcs" ELSE "custom_pcs" END) / "pack_size") * "pack_size"
		END AS "bought_pcs"
	FROM (
		SELECT
			"id", "status", "need_g", "need_ml", "need_pcs", "custom_amount", "pack_unit",
			"custom_amount" * CASE "custom_unit" WHEN 'g' THEN 1 WHEN 'kg' THEN 1000 END AS "custom_g",
			"custom_amount" * CASE "custom_unit" WHEN 'ml' THEN 1 WHEN 'l' THEN 1000 WHEN 'tsp' THEN 5 WHEN 'tbsp' THEN 15 END AS "custom_ml",
			"custom_amount" * CASE "custom_unit" WHEN 'pcs' THEN 1 END AS "custom_pcs",
			"pack_amount" * CASE "pack_unit" WHEN 'kg' THEN 1000 WHEN 'l' THEN 1000 WHEN 'tsp' THEN 5 WHEN 'tbsp' THEN 15 ELSE 1 END AS "pack_size"
		FROM "list_items"
		WHERE "product_id" IS NOT NULL AND "status" <> 'open'
	) AS "lines"
) AS "amounts"
WHERE "list_items"."id" = "amounts"."id";
