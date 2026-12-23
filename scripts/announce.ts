/**
 * Posts new release notes to the league's Discord channel. Runs after a successful production build on Vercel.
 *
 * To announce a change, add an entry at the top of release-notes.json with a new, unique id.
 * Each entry is posted once (posted ids are kept in the announced_releases table).
 * Never fails the build: any problem is logged and skipped.
 */
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { inArray } from "drizzle-orm";
import { announcedReleases } from "../src/db/schema";

type Release = { id: string; notes: string[] };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = any;

async function main() {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  const webhook = process.env.DISCORD_WEBHOOK_URL;
  if (process.env.VERCEL_ENV !== "production" || !url || !webhook) {
    console.log("[announce] Not a production deploy with a database and Discord webhook, skipping.");
    return;
  }
  const site = process.env.SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL;
  await announceReleases(drizzle(neon(url)), webhook, site);
}

export async function announceReleases(db: AnyDb, webhook: string, site?: string) {
  const releases = JSON.parse(readFileSync("release-notes.json", "utf8")) as Release[];
  const posted = new Set(
    (
      await db
        .select({ id: announcedReleases.id })
        .from(announcedReleases)
        .where(inArray(announcedReleases.id, releases.map((r) => r.id).concat("")))
    ).map((r: { id: string }) => r.id),
  );
  // Oldest first, so several updates in one deploy read in order.
  const fresh = releases.filter((r) => !posted.has(r.id) && r.notes.length).reverse();
  if (!fresh.length) {
    console.log("[announce] No new release notes.");
    return;
  }
  // Claim the notes before posting, so two builds at once can't both post them.
  const claimed = await db
    .insert(announcedReleases)
    .values(fresh.map((r) => ({ id: r.id })))
    .onConflictDoNothing()
    .returning({ id: announcedReleases.id });
  const ids = new Set<string>(claimed.map((c: { id: string }) => c.id));
  const lines = fresh.filter((r) => ids.has(r.id)).flatMap((r) => r.notes.map((n) => `• ${n}`));
  if (!lines.length) return;
  const link = site ? `\n${site.startsWith("http") ? site : `https://${site}`}` : "";
  const content = `🛠️ **Site update**\n${lines.join("\n")}${link}`.slice(0, 1990);
  const ok = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, username: "Cuck Classic", allowed_mentions: { parse: [] } }),
    signal: AbortSignal.timeout(5000),
  })
    .then((res) => res.ok || (console.log(`[announce] Discord returned ${res.status}.`), false))
    .catch((err) => (console.log("[announce] Discord post failed:", err), false));
  if (!ok) {
    // Let the next deploy try again.
    await db.delete(announcedReleases).where(inArray(announcedReleases.id, [...ids]));
    return;
  }
  console.log(`[announce] Posted ${ids.size} release note(s).`);
}

if (process.argv[1]?.endsWith("announce.ts")) {
  main().catch((err) => console.error("[announce] skipped:", err));
}
