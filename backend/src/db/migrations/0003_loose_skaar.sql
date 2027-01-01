CREATE TABLE "task_followups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"type" text NOT NULL,
	"note" text NOT NULL,
	"next_followup_date" date,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tasks" DROP CONSTRAINT "chk_task_priority";--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "segment" text DEFAULT 'Retail' NOT NULL;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "kyc_status" text DEFAULT 'Verified' NOT NULL;--> statement-breakpoint
ALTER TABLE "crm_buckets" ADD COLUMN "nature" text DEFAULT 'Service' NOT NULL;--> statement-breakpoint
ALTER TABLE "crm_buckets" ADD COLUMN "frequency" text DEFAULT 'Daily' NOT NULL;--> statement-breakpoint
ALTER TABLE "crm_buckets" ADD COLUMN "tat_days" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "crm_buckets" ADD COLUMN "checklist" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "task_reviews" ADD COLUMN "error_category" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "closed_date" date;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "ref_no" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "checklist_state" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "daily_capacity" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "task_followups" ADD CONSTRAINT "task_followups_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_followups" ADD CONSTRAINT "task_followups_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_task_followups_task" ON "task_followups" USING btree ("task_id");--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "chk_client_segment" CHECK ("clients"."segment" IN ('Retail', 'HNI', 'NRI', 'Corporate'));--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "chk_client_kyc_status" CHECK ("clients"."kyc_status" IN ('Verified', 'Re-KYC Due', 'Pending'));--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "chk_task_priority" CHECK ("tasks"."priority" IN ('Urgent', 'High', 'Medium', 'Low'));