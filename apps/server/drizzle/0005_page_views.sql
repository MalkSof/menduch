CREATE TABLE "page_view" (
	"day" date NOT NULL,
	"visitor" text NOT NULL,
	"path" text NOT NULL,
	"referrer" text DEFAULT '' NOT NULL,
	"views" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "page_view_day_visitor_path_pk" PRIMARY KEY("day","visitor","path")
);
