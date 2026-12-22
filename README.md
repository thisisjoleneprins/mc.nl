# Maison Coiffure — website + Studio

The custom Maison Coiffure website (Navy-led homepage direction, 14 Sep 2026) together with
**Maison Coiffure Studio**: the owner's private control centre for every page, price, photo and
menu label, with drafts, previews, publishing, history and the AI-ready published-content export.

**Read `_handoff/HANDOFF.md` first** — provisional identity decisions, photography permissions
still needed, and every open content item awaiting the owner.

## Running it

```bash
npm install        # first time on a new machine: delete node_modules first if it was
                   # installed on a different operating system
npm run dev        # development server on http://localhost:4321
npm run build      # production build (Vercel adapter)
npm run db:migrate # apply the database schema (also applied automatically on start)
npm run db:smoke   # read-only check of a running site against its database
```

Node 22+ required. The site needs `DATABASE_URL` (Neon Postgres, pooled connection string):
`neon env pull` writes it to `.env.local` for local work; on Vercel it is a project environment
variable. First-time setup and the full proof run: `bash scripts/neon-setup.sh` (on a Mac).

## Accessing Studio

1. Start the site (`npm run dev` or `npm run build && npm start`).
2. Open **http://localhost:4321/studio**.
3. The first visit offers **first-run setup**: create the owner account (name, email, password).
   There are no default or shared credentials anywhere.
4. After signing in: Overview → Pages / Treatments / Services & prices / Photos & videos / Blog /
   Brands / Menus & footer / Business details / Assistant content / Settings. The built-in
   **Owner guide** covers the everyday tasks (replace a photo, change a price, undo a mistake).

The workflow is always **Choose page → Edit → Save draft → Preview → Publish**. Nothing changes on
the public site until Publish is confirmed; publish validates required fields and price semantics
first and warns about photos whose client permission is unconfirmed.

## How it fits together

| Piece | Where |
| --- | --- |
| Content database (records + revisions + media registry + events + accounts) | Neon Postgres project `mute-fire-85376091`, branch `production` (schema `src/lib/schema.ts`, seeded on first start from `src/lib/seed.ts`); driver `pg` + Vercel `attachDatabasePool`, see `src/lib/db.ts` |
| Uploaded media (originals + web derivatives) | `media_files` table in the same database, served at `/media/…` |
| Studio | `src/pages/studio/`, engine in `src/lib/studio.ts`, auth in `src/lib/auth.ts` |
| Public pages (server-rendered from published content) | `src/pages/`, read helpers in `src/lib/pub.ts` |
| Assistant export (published content only, bearer token) | `GET /api/assistant/content/v1`, token in Studio → Settings |
| Dynamic sitemap from publication state | `/sitemap.xml` |
| Motion/interaction controller | `public/scripts/motion.js` |
| Archive-derived web images | `public/images/` (originals in the preserved archive stay untouched) |
| Acceptance tests | `verify.mjs` (public site), `studio-verify.mjs` (Studio + AI-readiness, needs a FRESH database), `scripts/db/persist-check.mjs` (write → restart → read), `scripts/db/smoke.mjs` (read-only, safe on production) |

**Backups:** everything lives in the Neon database, which has point-in-time restore (restore
window per the Neon plan) from the Neon console; Studio → Settings also offers a JSON export.

**Deployment:** Vercel (`@astrojs/vercel`). Environment variables: `DATABASE_URL` (Production =
Neon `production` branch; Preview = Neon `preview` branch so staging never edits the live site)
and `STUDIO_SETUP_CODE` (required on Vercel to create the first owner account).
Hosted uploads are limited to ~4.5 MB per request; Studio scales larger photos down in the browser
before uploading.

## Deliberate behaviour

- Everything renders without JavaScript; motion is progressive enhancement and
  `prefers-reduced-motion` shows final states instantly. Both homepage marquees pause on
  hover/focus, have Pause/Play controls, become manual swipe rows on touch and static layouts
  under reduced motion; loop clones are aria-hidden and out of the tab order.
- The booking picker uses the same Studio catalogue for online bookings and requests.
  First colour, toner and highlights visits route to the free 15-minute consultation.
  The WhatsApp and email alternatives send requests for personal confirmation.
- Prices live once in shared records: a Studio price edit updates the treatment page, catalogue,
  homepage previews, booking selector and assistant export together on publish.
- Only explicitly published content reaches visitors, crawlers, the sitemap and the assistant
  export; drafts, internal notes and unconfirmed brands never leave Studio.

## Booking settings

Studio → Business details → How visitors book controls the calendar. Choose WhatsApp / email and publish to turn off all online appointments. Choose Cal.com and use the profile `maisoncoiffure` to enable the verified event list. An unknown profile falls back to requests.

The booking page and its treatment links use a robots meta tag and an HTTP `X-Robots-Tag` header with `noindex`. Keep `/book` out of the sitemap and allow crawlers to read its directives. Anyone with the link can still visit. Maintain the separate search indexing and Discover settings in Cal.com. The inline embed uses public event links and needs no account password.

The 21 December update enables Cal.com once for the original profile and adds permanent `bookingId` values to Studio service rows. The mapping in `src/lib/booking.ts` uses those IDs in picker order, joined by `+` for bundles. A suffix such as `:Medium` selects a hair length. Each entry records the public event slug and reserved minutes. Compare the published price and treatment time with the defaults in `src/data/services.ts` before booking. The site falls back to requests for an unmatched combination, changed price or duration, or very long hair. To add a route, verify a single continuous slot on the public Cal.com page and check the salon calendar, conflict settings, price, location and confirmation flow before updating the mapping. Keep the calendar in Europe/Amsterdam.

The picker embeds the Cal.com event that matches the website selection. Regular cuts reserve 55 minutes, student and teen cuts 45 each. Show the actual slot before booking. First colour visits always start with the consultation. Returning clients can book an agreed colour or an available bundle. The shared foil and coaching events receive the agreed treatment in the notes. The 135-minute Colour & Coach slot covers roots, all-over semi-permanent colour or short permanent colour.

Leave unmatched services and combinations on requests until matching events exist. These include standalone massages, recovery programmes, standalone coaching and intake, full-head foils, longer cap highlights and semi-permanent colour on ends only. Cal.com’s quarter-head foils and 45-minute coaching upgrade have no corresponding website options.
