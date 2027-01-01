DROP INDEX "idx_clients_active_name";--> statement-breakpoint
DROP INDEX "idx_tasks_active_created_desc";--> statement-breakpoint
DROP INDEX "idx_tasks_status_created_desc";--> statement-breakpoint
CREATE INDEX "idx_task_followups_created_id_desc" ON "task_followups" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_clients_active_name" ON "clients" USING btree ("is_active","name","id");--> statement-breakpoint
CREATE INDEX "idx_tasks_active_created_desc" ON "tasks" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "tasks"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_tasks_status_created_desc" ON "tasks" USING btree ("status","created_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "tasks"."deleted_at" IS NULL;