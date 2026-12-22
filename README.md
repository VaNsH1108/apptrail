# AppTrail

A Kanban board for your job search that keeps itself up to date from Gmail.

Confirmation emails create cards, assessment and interview invites move them forward, offers and rejections close them out. When AppTrail isn't sure what an email means or which card it belongs to, it puts it in a **review queue** instead of guessing, and it learns from what you decide there.

Classification runs entirely on your server with built-in rules. No AI service, no API key: emails are never sent anywhere except from Google to your server.

**Stack:** Next.js 15 (App Router, TypeScript) · Tailwind CSS · Prisma + Postgres · NextAuth (Google OAuth, Gmail read-only) · Vitest · GitHub Actions · Vercel Cron.

## Features

| | |
|---|---|
| **Board** | Wishlist → Applied → OA/Assessment → Interview → Offer → Rejected. Drag and drop between and within columns, add/edit/delete cards, filter by company or role. |
| **Gmail sync** | Fetches recent job-related mail, classifies each message with built-in rules, extracts company and role, then updates or creates the matching card. The first sync looks back 90 days (up to 500 messages), later ones 30 days. Runs on a schedule and via "Sync now". |
| **Review queue** | Low-confidence classifications, ambiguous company matches, and non-confirmation emails for unknown companies wait here. Accept (choose a card or create one, pick the stage) or dismiss, one at a time or in bulk ("Dismiss all unclear"). Each item links to the message in Gmail. |
| **Learning** | Accepting an email from an employer's own domain teaches AppTrail that domain's company, so its next emails can be applied automatically. Dismissing with "Always ignore emails from…" skips that sender from then on. Learned senders are listed in Settings and can be forgotten. Shared domains (LinkedIn, Naukri, Greenhouse, Workday, background-check vendors, Gmail) are never learned. |
| **Privacy** | Only the Gmail message id and extracted fields are stored, never subjects or bodies. The UI explains every scope. "Disconnect" revokes the Google grant and deletes all email records and learned senders. |
| **Analytics** | Applications per week, response rate, stage-conversion funnel, average days to first response, breakdown by source (LinkedIn, Naukri, referral, company site). |
| **CSV** | Export everything; import from our format or a hand-made sheet (loose headers and stage/source names). |

## How the sync works

```
Gmail search (job keywords, last N days)
  → skip message ids already processed
  → fetch message in memory
  → classify:  built-in rules (weighted patterns + company/role extraction)
  → learned:   sender rules from your review decisions (known company, or ignore)
  → decide:    match company (normalised: "Acme Technologies Pvt Ltd" → "acme"), disambiguate by role
  → auto-apply if confident and unambiguous, otherwise queue for review
  → store: message id, date, sender domain, category, company, role, confidence, status
```

Rules in [src/lib/sync/decide.ts](src/lib/sync/decide.ts):

- Cards only move **forward** from email (an assessment invite never pulls an interview card back). A rejection can close any open card except one with an offer. Manual drags are never restricted.
- A confident **confirmation** from an unknown company creates a card automatically. Any other email for an unknown company goes to review; a mis-extracted company name shouldn't create junk cards.
- Fuzzy company matches and several cards at the same company without a clear role match go to review.
- Auto-apply needs classifier confidence ≥ 0.75.
- An email classified as irrelevant with less than 0.5 confidence goes to review ("Unclear: is this job-related?") instead of being dropped.
- Background-check emails (OnGrid, AuthBridge, HireRight and similar vendors) are proposed as **Offer**, always for review, never applied automatically. The vendor is never taken as the company; the employer is read from phrases like "engaged by Acme" or "on behalf of Acme".

**Classifier.** [src/lib/classifier/rules.ts](src/lib/classifier/rules.ts) scores weighted patterns per category (subject matches count double), with tie-breaks that let a rejection beat the "thank you for applying" text it usually contains. It extracts company from the subject/body first, then the sender (with known ATS and job-board domains such as Greenhouse, Lever, Workday, LinkedIn and Naukri skipped). Anything the rules can't place confidently goes to review. Your decisions there are stored as sender rules ([src/lib/sync/sender-rules.ts](src/lib/sync/sender-rules.ts)) and applied before matching on later syncs.

## Local setup

Requirements: Node 20+, Docker (or any Postgres 14+).

```bash
git clone https://github.com/VaNsH1108/apptrail.git
cd apptrail
cp .env.example .env          # then fill it in (see below)
docker compose up -d          # Postgres on :5432
npm install
npx prisma migrate deploy
npm run db:seed               # optional: demo data for demo@apptrail.local
npm run dev                   # http://localhost:3000
```

With `ENABLE_DEMO_LOGIN=true` (development only), you can click **Try the demo account** to use the board, CSV and analytics without any Google setup.

### Google OAuth

1. In Google Cloud Console, create a project and **enable the Gmail API**.
2. Under **OAuth consent screen**, choose *External*, add the scope `https://www.googleapis.com/auth/gmail.readonly`, and add yourself as a test user.
3. Under **Credentials**, create an **OAuth client ID** (Web application) with the redirect URI `http://localhost:3000/api/auth/callback/google` (and your production URL's equivalent).
4. Put the client id and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

`gmail.readonly` is a *restricted* scope. While the app is in "Testing", only listed test users can sign in and refresh tokens expire after 7 days. Publishing for other users requires Google's verification and security assessment.

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `NEXTAUTH_URL`, `NEXTAUTH_SECRET` | NextAuth base URL and signing secret (`openssl rand -base64 32`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth client |
| `CRON_SECRET` | Bearer token required by `/api/cron/sync` |
| `SYNC_LOOKBACK_DAYS` | How far back each sync searches (default 30) |
| `FIRST_SYNC_LOOKBACK_DAYS` | How far back a user's first sync searches (default 90) |
| `ENABLE_DEMO_LOGIN` | `true` enables the passwordless demo account (ignored in production) |

## Scripts

| Command | |
|---|---|
| `npm run dev` | Dev server |
| `npm test` | Vitest: classifier on fake email fixtures, decision logic, sender rules, analytics, CSV |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Prisma generate + Next build |
| `npm run db:migrate` | Create a new migration after editing `prisma/schema.prisma` |
| `npm run db:seed` | Demo data |

## Tests

The classifier tests run against invented emails in [tests/fixtures/emails.ts](tests/fixtures/emails.ts): Greenhouse, LinkedIn, Naukri and Workday confirmations, HackerRank and Codility assessments, interview invites, two styles of rejection, an offer letter, a job-alert digest, a newsletter, a referral, background-check emails, and two deliberately ambiguous emails that must **not** be classified confidently. Tests make no network calls. To add a case, append a fixture with the expected category, company and role.

## Deploy (Vercel + managed Postgres)

1. Create a Postgres database (Neon, Supabase, Vercel Postgres, RDS…) and copy its connection string.
2. Import the repository into Vercel and set the environment variables above (`NEXTAUTH_URL` = your production URL).
3. Set the build command to `npm run vercel-build`, which runs `prisma migrate deploy` before `next build`.
4. Add `https://<your-domain>/api/auth/callback/google` to the Google OAuth client's redirect URIs.
5. Vercel Cron calls `/api/cron/sync` using [vercel.json](vercel.json) and sends `Authorization: Bearer $CRON_SECRET` automatically. The default schedule is daily, the most Vercel's Hobby plan allows; on Pro you can raise it (e.g. `0 */6 * * *`).

Elsewhere (Railway, Fly, a VPS), run `npm run build && npm start` and trigger the cron endpoint from any scheduler:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/api/cron/sync
```

## CI

[.github/workflows/ci.yml](.github/workflows/ci.yml) starts Postgres, applies migrations, checks that the migrations match the schema, then runs typecheck, tests and a production build.

## Project layout

```
prisma/                 schema, migrations, seed
src/lib/domain.ts       stages, sources, transitions, company normalisation
src/lib/classifier/     built-in rules (patterns, extraction, shared-domain lists)
src/lib/sync/           decide (pure matching), sender-rules (learning), run (Gmail → DB)
src/lib/gmail.ts        token refresh, search, message parsing (REST, no googleapis dependency)
src/lib/analytics.ts    metrics (pure)
src/lib/csv.ts          import/export (pure)
src/app/api/            route handlers (applications, review, sync, cron, csv, gmail)
src/app/(app)/          board, review, analytics, settings pages
tests/                  vitest suites + fake email fixtures
```

## Known limitations

- Sync is sequential, with up to 150 new messages per run. A very large first sync on a serverless host may need a few runs; the route sets `maxDuration = 300`.
- Company matching is name-based. Recruiters who write from personal domains, or agencies writing on a client's behalf, usually end up in the review queue.
- OAuth tokens are stored in Postgres in plain columns (standard for NextAuth's Prisma adapter). For production, use database encryption at rest, or add column encryption for `Account.refresh_token`.
