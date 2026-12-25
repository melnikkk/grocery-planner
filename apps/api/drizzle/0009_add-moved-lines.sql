ALTER TABLE "list_items" ADD COLUMN "moved_group" "list_group";--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "moved_store_id" uuid;--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_moved_store_id_stores_id_fk" FOREIGN KEY ("moved_store_id") REFERENCES "public"."stores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "list_items_moved_store_id_idx" ON "list_items" USING btree ("moved_store_id");--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_moved_store_group" CHECK (("list_items"."moved_group" is not distinct from 'store') = ("list_items"."moved_store_id" is not null));