-- Programs created before the is_public flag (and new ones left unchecked)
-- never appeared on the public home schedule. Flip existing rows to public
-- and make future inserts default to public; managers can still opt out.
ALTER TABLE "programs" ALTER COLUMN "is_public" SET DEFAULT true;--> statement-breakpoint
UPDATE "programs" SET "is_public" = true WHERE "is_public" = false;
