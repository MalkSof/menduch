ALTER TABLE "chat_message" ADD COLUMN "kind" text DEFAULT 'chat' NOT NULL;--> statement-breakpoint
ALTER TABLE "seat" ADD COLUMN "personality" text DEFAULT 'clasico' NOT NULL;