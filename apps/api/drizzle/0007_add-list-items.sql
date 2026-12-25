CREATE TYPE "public"."list_group" AS ENUM('store', 'fresh', 'any');--> statement-breakpoint
CREATE TABLE "list_items" (
	"id" uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"menu_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"name" text NOT NULL,
	"brand_note" text,
	"pack_amount" numeric(12, 3),
	"pack_unit" "unit",
	"need_g" numeric(18, 3),
	"need_ml" numeric(18, 3),
	"need_pcs" numeric(18, 3),
	"group" "list_group" NOT NULL,
	"store_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "list_items_store_group" CHECK (("list_items"."group" = 'store') = ("list_items"."store_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "list_items_menu_product_unique" ON "list_items" USING btree ("menu_id","product_id");--> statement-breakpoint
CREATE INDEX "list_items_product_id_idx" ON "list_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "list_items_store_id_idx" ON "list_items" USING btree ("store_id");--> statement-breakpoint
-- Every menu has a list, so the menus that already exist get the lines the app would calculate.
INSERT INTO "list_items" ("household_id", "menu_id", "product_id", "name", "brand_note", "pack_amount", "pack_unit", "need_g", "need_ml", "need_pcs", "group", "store_id")
SELECT
	"household_id", "menu_id", "product_id", "name", "brand_note", "pack_amount", "pack_unit",
	CASE WHEN "g" IS NOT NULL THEN greatest(round("g", 3), 0.001) END,
	CASE WHEN "ml" IS NOT NULL THEN greatest(round("ml", 3), 0.001) END,
	CASE WHEN "pcs" IS NOT NULL THEN greatest(round("pcs", 3), 0.001) END,
	CASE WHEN "buy_fresh" THEN 'fresh' WHEN "store_id" IS NOT NULL THEN 'store' ELSE 'any' END::"list_group",
	CASE WHEN NOT "buy_fresh" THEN "store_id" END
FROM (
	SELECT
		"menus"."household_id", "menus"."id" AS "menu_id", "products"."id" AS "product_id", "products"."name",
		"products"."brand_note", "products"."pack_amount", "products"."pack_unit", "products"."buy_fresh", "products"."store_id",
		sum("recipe_ingredients"."amount" * CASE "recipe_ingredients"."unit" WHEN 'g' THEN 1 WHEN 'kg' THEN 1000 END * "menu_dishes"."portions" / "recipes"."portions") AS "g",
		sum("recipe_ingredients"."amount" * CASE "recipe_ingredients"."unit" WHEN 'ml' THEN 1 WHEN 'l' THEN 1000 WHEN 'tsp' THEN 5 WHEN 'tbsp' THEN 15 END * "menu_dishes"."portions" / "recipes"."portions") AS "ml",
		sum("recipe_ingredients"."amount" * CASE "recipe_ingredients"."unit" WHEN 'pcs' THEN 1 END * "menu_dishes"."portions" / "recipes"."portions") AS "pcs"
	FROM "menu_dishes"
	INNER JOIN "menus" ON "menus"."id" = "menu_dishes"."menu_id"
	INNER JOIN "recipes" ON "recipes"."id" = "menu_dishes"."recipe_id"
	INNER JOIN "recipe_ingredients" ON "recipe_ingredients"."recipe_id" = "recipes"."id"
	INNER JOIN "products" ON "products"."id" = "recipe_ingredients"."product_id"
	GROUP BY "menus"."id", "products"."id"
) AS "needs";
