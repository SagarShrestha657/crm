CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE INDEX "idx_audit_logs_created_id_desc" ON "audit_logs" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_audit_logs_action_trgm" ON "audit_logs" USING gin ("action" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_logs_actor_username_trgm" ON "audit_logs" USING gin ("actor_username" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_clients_active_name" ON "clients" USING btree ("is_active","name");--> statement-breakpoint
CREATE INDEX "idx_clients_name_trgm" ON "clients" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_clients_code_trgm" ON "clients" USING gin ("client_code" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_crm_buckets_active_sort" ON "crm_buckets" USING btree ("is_active","sort_order","name");--> statement-breakpoint
CREATE INDEX "idx_refresh_sessions_active_user" ON "refresh_sessions" USING btree ("user_id") WHERE "refresh_sessions"."revoked_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_refresh_sessions_active_family" ON "refresh_sessions" USING btree ("family_id") WHERE "refresh_sessions"."revoked_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_tasks_checker" ON "tasks" USING btree ("checker_id") WHERE "tasks"."checker_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_tasks_active_created_desc" ON "tasks" USING btree ("created_at" DESC NULLS LAST) WHERE "tasks"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_tasks_status_created_desc" ON "tasks" USING btree ("status","created_at" DESC NULLS LAST) WHERE "tasks"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_tasks_code_trgm" ON "tasks" USING gin ("task_code" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_tasks_activity_trgm" ON "tasks" USING gin ("activity_label" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_users_active_role_display" ON "users" USING btree ("is_active","role_id","display_name");