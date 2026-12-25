CREATE TABLE "race_barrio" (
	"day" date NOT NULL,
	"player" text NOT NULL,
	"barrio" text NOT NULL,
	"points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "race_barrio_day_player_pk" PRIMARY KEY("day","player")
);
--> statement-breakpoint
CREATE TABLE "race_ghost" (
	"id" text PRIMARY KEY NOT NULL,
	"player" text NOT NULL,
	"name" text NOT NULL,
	"car" text NOT NULL,
	"circuit" text NOT NULL,
	"kind" text NOT NULL,
	"score" integer NOT NULL,
	"track" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "race_ghost_player_idx" ON "race_ghost" USING btree ("player","created_at");