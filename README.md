# The MTG Cuck Classic

Standings, results and stats for our Two-Headed Giant Magic: The Gathering league.

Teams change every session, so the site keeps a record for each **player** (the main scoreboard) and for each **pair of players** who teamed up.

## What it tracks

- Every best-of-3 match: date, set, format, both teams, and the colors each player's deck used
- Every game: who won and each team's final life total
- Standings: 3 points per match win, tiebreaker game win %
- MIC (Most Impactful Card) and LIC (Least Impactful Card) for each match, with card search and images from Scryfall, plus who played each
- Player pages: record with each teammate, win rate by color, MIC and LIC counts
- Teams: record for every pairing and head-to-head results
- Discord release notes: add an entry to release-notes.json; it is posted once after the next production deploy
- Ratings: Elo-style player ratings (start at 1500; team strength is the average of both players, K = 32; a 2-1 win counts two-thirds as much as a 2-0 sweep)
- Pairings page: suggests teams for the next match so partners rotate, with a button that pre-fills the match form
- Life counter (/life): full-screen phone counter for both teams (starts at 30), tracks the best of 3 and fills in the match form when it ends
- Rivalries on player pages: best and worst partner, nemesis, favorite opponent, record against each opponent
- Schedule: each player ticks the days they can play this week or the next few; Discord tags people to fill it in and announces any day that works for all four
- Stats: color and color-pair win rates, sweeps, closest games by final life, top MIC and LIC cards, per-set leaders

## Recording results

Go to `/admin` (link in the footer), sign in with the admin password, and click **Record a match**. You can also add players and sets there, edit or delete any match (Edit is also on each match page when you are signed in). Sets are picked from Scryfall's list when you record a match.

## Deploying on Vercel

1. Sign in at [vercel.com](https://vercel.com) with GitHub and choose **Add New → Project**, then import this repo.
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it to the project. This adds `DATABASE_URL` for you.
3. In **Settings → Environment Variables**, add `ADMIN_PASSWORD` with the password you want for the admin page.
4. Redeploy (Deployments → ⋯ → Redeploy). Each deploy creates or updates the database tables and adds the starting players automatically.

5. Optional, for Discord alerts: in Discord open your channel's **Edit Channel → Integrations → Webhooks → New Webhook**, copy its URL, add it in Vercel as `DISCORD_WEBHOOK_URL`, and redeploy. To tag people, add each player's Discord user ID on the Admin page (Discord: Settings → Advanced → Developer Mode, then right-click a person → Copy User ID).

Every push to `main` deploys again on its own.

## Running locally

```bash
npm install
npm run seed:sample   # optional: fill the local database with made-up matches
npm run dev           # http://localhost:3000, admin password "dev"
```

Without a `DATABASE_URL` the app uses an embedded Postgres stored in `./.pglite`, so no database setup is needed for local work.

## Changing the database

Edit `src/db/schema.ts`, then run `npm run db:generate` to create a migration in `drizzle/`. It is applied on the next deploy.

## Stack

Next.js 16 (App Router), Tailwind CSS 4, Drizzle ORM, Neon Postgres.
