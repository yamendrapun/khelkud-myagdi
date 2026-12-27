# Khelkud Myagdi (खेलकुद म्याग्दी)

[![CI](https://github.com/yamendrapun/khelkud-myagdi/actions/workflows/ci.yml/badge.svg)](https://github.com/yamendrapun/khelkud-myagdi/actions/workflows/ci.yml)

A bilingual (Nepali / English) listings site for **melas, sports tournaments and cultural events** in Myagdi district, Nepal. Visitors can see what's on, when (in the Nepali Bikram Sambat calendar), live tie sheets and results. Organizers log in with their phone number to publish events, run knockout brackets and record prizes.

Built with **Next.js 16 (App Router), React 19, Tailwind CSS v4** and shadcn/ui-style components, in TypeScript.

**Live demo: [khelkud-myagdi.vercel.app/en](https://khelkud-myagdi.vercel.app/en)** (Vercel + Neon Postgres). This link opens it in English; without `/en` it starts in Nepali. To try the dashboard, click **Organizers**, pick the admin account `9800000000` and enter the code shown on screen. It's a shared demo, so other visitors may have changed the data.

![Home page](docs/screenshots/home-en.png)

| Event page (mobile) | Home in Nepali (mobile) |
|---|---|
| <img src="docs/screenshots/mobile-event-en.png" width="300"> | <img src="docs/screenshots/mobile-home-ne.png" width="300"> |

## Features

**For visitors**
- Home page and a month calendar
- Event list with **Upcoming / This month / Past** tabs, events grouped by month, search, place and category filters, a year filter for past events, and "Show more" paging
- Every date shown in **Bikram Sambat** (Nepali calendar) as well as AD
- Full **Nepali / English** switch, including Devanagari numerals (`२०८३`, `रु. १,०५,०००`)
- Knockout **tie sheets** with byes, scores, tie-breakers and volleyball set scores
- Results page with champions, runners-up and individual awards
- Share links with generated Open Graph preview images for Facebook, Viber and WhatsApp

**For organizers and staff**
- Login with **phone number + one-time code**, no passwords
- **Three roles**: admin, editor and organizer, each with its own dashboard (see [Roles](#roles))
- Event form with a **live preview** of the public page
- **Tie sheet editor**: drag teams into the draw, enter scores and man of the match
- Prizes and awards that fit the sport (e.g. top scorer for football, best spiker for volleyball)
- Admin tools: a **Team** tab to add editors and admins, organizer verification, and sponsor ads with their views and clicks
- **Log out everywhere** from any device

## Screenshots

| | |
|---|---|
| ![Event list](docs/screenshots/events-en.png) | <img src="docs/screenshots/mobile-events-past-ne.png" width="300"> |
| Event list: tabs with counts, grouped by month | Past events with the year filter (phone, Nepali) |
| ![Event detail](docs/screenshots/event-en.png) | ![Tie sheet](docs/screenshots/tiesheet-en.png) |
| Event detail: schedule, prizes, rules, contacts | Public tie sheet |
| ![Tie sheet editor](docs/screenshots/dashboard-tiesheet-en.png) | ![Event form](docs/screenshots/dashboard-event-form-en.png) |
| Organizer tie sheet editor | Event form with live preview |
| ![Calendar in Nepali](docs/screenshots/calendar-ne.png) | ![Results](docs/screenshots/results-en.png) |
| Calendar in Bikram Sambat | Results |

## Technical highlights

- **Bikram Sambat dates** (`src/lib/dates.ts`). Dates are stored as AD `YYYY-MM-DD` and converted with a month-length table, because BS months don't follow a formula. Event status (live / upcoming / finished) uses Nepal time (UTC+5:45).
- **Compact bracket model** (`src/lib/bracket.ts`). A tie sheet stores only the first-round slots and each match result. Later rounds, winners and the champion are worked out every time from those, so they can never get out of sync. When an earlier result changes, results that depended on it are cleared.
- **Type-safe i18n** (`src/lib/i18n.ts`). Translation keys are typed from the Nepali dictionary, so a key missing from the English one is a compile error. User content is stored as `{ ne, en }` and falls back to the other language when one is blank.
- **Role-based permissions in one place** (`src/lib/permissions.ts`). A single `can(session, action, event)` function holds the whole permission table, with a unit test for every role and action. Pages use it to show or hide things; every server action calls it again before changing data.
- **JWT sessions** (`src/lib/jwt.ts`). Standard HS256 JWTs signed with [`jose`](https://github.com/panva/jose), in `httpOnly` cookies (never readable by page scripts). They last 7 days and are renewed once a day while in use by `src/proxy.ts`, which also turns away roles that can't use a section. The token is only a claim: each request re-checks the person's role and session version against the data, so demoting someone or **logging out everywhere** takes effect immediately.
- **One-time codes** (`src/lib/auth.ts`). 5-minute expiry, 5 tries, 30 s before a new code can be sent; only a keyed hash is stored.
- **Two storage backends behind one interface** (`src/lib/db.ts`). The whole app reads through `getData()` and writes through `mutate()`. With `DATABASE_URL` set, the data lives in **PostgreSQL** as one `jsonb` row, and `mutate()` locks that row for the length of a change, so writes from many serverless instances queue up instead of overwriting each other (tested with 50 concurrent writes). Without it, a **JSON file** is used, saved atomically (temp file + rename), so `npm run dev` needs no setup.
- **Serverless-safe login codes.** With Postgres, one-time codes live in a table, so any instance can check them. Only an HMAC of each code is stored, and the try counter is updated before comparing, so parallel guesses can't get around the 5-try limit.
- **Hidden until it's time.** While registration is still open, visitors don't see the draw. The final's score and the winners stay hidden until the event has finished.

## Run it locally

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

### Try the dashboard

1. Click **Log in** (top right).
2. In demo mode the login page lists sample accounts and shows the one-time code on screen.
   - **Admin** `9800000000`: everything, including ads and the Team tab
   - **Editor** `9800000001`: edit any event and verify organizers
   - **Any organizer**: only that organizer's events and tie sheets
3. A new phone number can register as a new organizer.

### Roles

| Action | Admin | Editor | Organizer |
|---|---|---|---|
| Create events | ✅ for any organizer | ✅ for any organizer | ✅ own only |
| Edit events, tie sheets, scores, awards | ✅ all | ✅ all | ✅ own only |
| Delete events | ✅ | ❌ | ✅ own only |
| Verify organizers | ✅ | ✅ | ❌ |
| Manage sponsor ads | ✅ | ❌ | ❌ |
| Manage the team (add or remove editors and admins) | ✅ | ❌ | ❌ |

Owners are the phone numbers in the `ADMIN_PHONES` setting. They are always admins and can't be removed from the dashboard, so the site can't be locked out.

Run `npm run reset-data` (with the server stopped) to restore the sample data.

### Run with Docker (app + PostgreSQL)

```bash
docker compose up --build
```

Open http://localhost:3000. Compose starts PostgreSQL with a persistent volume and the app (Next.js standalone build, non-root, about 240 MB image). Tables and sample data are created on first start.

```bash
docker compose exec app node scripts/db-reset.mjs   # restore the sample data
docker compose down -v                              # stop and delete the database
```

Set `SESSION_SECRET`, `POSTGRES_PASSWORD` and `NEXT_PUBLIC_SITE_URL` in the environment (or a `.env` file next to `docker-compose.yml`) before using it on a real server.

## Deploy

| Host | Storage | Notes |
|---|---|---|
| **Vercel + Neon** (live demo) | PostgreSQL | Import the repo in Vercel, then add a Neon database under **Storage** (it sets `DATABASE_URL`). Also set `SESSION_SECRET`, `ADMIN_PHONES`, `DEMO_OTP` and `NEXT_PUBLIC_SITE_URL`. Tables are created on the first request. |
| **Render** (optional) | JSON file | `render.yaml` sets up a free web service. The free plan has no persistent disk, so data resets to the sample data on restart. Add `DATABASE_URL` to keep changes. |
| **Any VPS** | PostgreSQL | `docker compose up -d --build` behind a reverse proxy with HTTPS. |

## Project structure

```
src/
  app/                 Routes (App Router)
    page.tsx           Home
    en/                Opens the site in English, for shared links
    events/            Event list, event page, Open Graph image
    calendar/          Month calendar
    tiesheet/          Public tie sheets
    results/           Winners and awards
    login/             Phone + one-time code login
    dashboard/         Organizer and admin dashboard
    api/track/         View and click counter
  components/          UI components; ui/ holds the primitives
  lib/
    actions.ts         Server actions (all data changes)
    permissions.ts     Roles and what each can do
    jwt.ts             JWT session tokens
    auth.ts            Sessions and one-time codes
  proxy.ts             Quick token check and renewal for /dashboard
    bracket.ts         Tie sheet logic
    awards.ts          Prizes and awards for each event type
    dates.ts           Bikram Sambat conversion and formatting
    i18n.ts            Nepali and English text
    db.ts              getData() / mutate(): Postgres or JSON file
    pg.ts              Postgres pool, schema and transactions
    queries.ts         Read helpers
data/seed.json         Sample data
scripts/db-reset.mjs   Restore the sample data in Postgres
Dockerfile, docker-compose.yml
```

## Scripts

```bash
npm run dev         # development server
npm run build       # production build
npm start           # run the production build
npm run typecheck   # TypeScript check
npm test            # unit and component tests (Vitest)
npm run test:watch  # tests in watch mode
npm run reset-data  # restore the sample data (JSON file)
npm run db:reset    # restore the sample data (Postgres, uses DATABASE_URL)
```

## Next steps

- Split the data document into proper tables (events, organizers, ads) as the data grows
- Send login codes through a Nepali SMS gateway (e.g. Sparrow SMS)
- Add the BS 2085 calendar and later years (before April 2028)
- Let organizers upload banners (e.g. to Cloudflare R2)
