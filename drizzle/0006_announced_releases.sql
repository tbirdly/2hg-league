CREATE TABLE "announced_releases" (
	"id" text PRIMARY KEY NOT NULL,
	"posted_at" timestamp DEFAULT now() NOT NULL
);
