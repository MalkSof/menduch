ALTER TYPE "public"."seat_mode" ADD VALUE 'house_ai';--> statement-breakpoint
ALTER TABLE "coach_note" ADD COLUMN "order" text;--> statement-breakpoint
ALTER TABLE "coach_note" ADD COLUMN "done" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "seat" ADD COLUMN "playbook" jsonb;