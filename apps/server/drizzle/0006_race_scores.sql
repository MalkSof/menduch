CREATE TABLE "race_score" (
	"board" text NOT NULL,
	"player" text NOT NULL,
	"name" text NOT NULL,
	"car" text NOT NULL,
	"score" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "race_score_board_player_pk" PRIMARY KEY("board","player")
);
--> statement-breakpoint
CREATE INDEX "race_score_board_idx" ON "race_score" USING btree ("board","score");