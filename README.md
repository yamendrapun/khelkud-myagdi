# Khelkud Myagdi (खेलकुद म्याग्दी)

A bilingual (Nepali / English) listings site for **melas, sports tournaments and cultural events** in Myagdi district, Nepal. Visitors can see what's on, when (in the Nepali Bikram Sambat calendar), live tie sheets and results. Organizers log in with their phone number to publish events, run knockout brackets and record prizes.

Built with **Next.js 16 (App Router), React 19, Tailwind CSS v4** and shadcn/ui-style components, in TypeScript.

**Live demo: [khelkud-myagdi.onrender.com](https://khelkud-myagdi.onrender.com)**. To try the dashboard, click **Organizers**, pick the admin account `9800000000` and enter the code shown on screen. The demo runs on a free plan: the first visit after a quiet spell can take up to a minute to wake up, and any changes reset to the sample data when the server restarts.

![Home page](docs/screenshots/home-en.png)

| Event page (mobile) | Home in Nepali (mobile) |
|---|---|
| <img src="docs/screenshots/mobile-event-en.png" width="300"> | <img src="docs/screenshots/mobile-home-ne.png" width="300"> |

## Features

**For visitors**
- Home, event list with search and category filters, and a month calendar
- Every date shown in **Bikram Sambat** (Nepali calendar) as well as AD
- Full **Nepali / English** switch, including Devanagari numerals (`२०८३`, `रु. १,०५,०००`)
- Knockout **tie sheets** with byes, scores, tie-breakers and volleyball set scores
- Results page with champions, runners-up and individual awards
- Share links with generated Open Graph preview images for Facebook, Viber and WhatsApp

**For organizers and admins**
- Login with **phone number + one-time code**, no passwords
- Event form with a **live preview** of the public page
- **Tie sheet editor**: drag teams into the draw, enter scores and man of the match
- Prizes and awards that fit the sport (e.g. top scorer for football, best spiker for volleyball)
- Admin tools: verify organizers, manage sponsor ads and see their views and clicks

## Screenshots

| | |
|---|---|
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
- **Server actions with permission checks** (`src/lib/actions.ts`). Every change is a React server action that checks the session itself: admin, or the organizer who owns that event.
- **Stateless sessions** (`src/lib/auth.ts`). HMAC-signed cookies, plus rate-limited one-time codes (5-minute expiry, 5 tries, 30 s before a new code can be sent).
- **Simple, swappable storage** (`src/lib/db.ts`). Data is one JSON document kept in memory. Writes are queued one at a time and saved atomically (write to a temp file, then rename). Moving to PostgreSQL only means rewriting `db.ts` and `queries.ts`.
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

1. Click **Organizers** (top right).
2. In demo mode the login page lists sample accounts and shows the one-time code on screen.
   - **Admin** `9800000000`: every event, ads and organizer verification
   - **Any organizer**: only that organizer's events and tie sheets
3. A new phone number can register as a new organizer.

Run `npm run reset-data` (with the server stopped) to restore the sample data.

## Project structure

```
src/
  app/                 Routes (App Router)
    page.tsx           Home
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
    auth.ts            Sessions and one-time codes
    bracket.ts         Tie sheet logic
    awards.ts          Prizes and awards for each event type
    dates.ts           Bikram Sambat conversion and formatting
    i18n.ts            Nepali and English text
    db.ts, queries.ts  Storage and queries
data/seed.json         Sample data
```

## Scripts

```bash
npm run dev         # development server
npm run build       # production build
npm start           # run the production build
npm run typecheck   # TypeScript check
npm run reset-data  # restore the sample data
```

## Next steps

- Move storage to PostgreSQL (only `db.ts` and `queries.ts` change)
- Send login codes through a Nepali SMS gateway (e.g. Sparrow SMS)
- Add the BS 2084 calendar and later years
- Let organizers upload banners (e.g. to Cloudflare R2)

Data is saved to a local file, so the app needs a host with a writable disk (a VPS, Render, Railway or Fly.io), not serverless hosting.
