# Fochouse

**A study planner and focus game for university students.** Every focused minute earns electricity and building materials. You spend them to upgrade your house, buy land parcels and place famous Serbian landmarks, and you compete with friends on a shared, growing map.

Built for my own studies at ETF (School of Electrical Engineering, Belgrade), then turned into a small multiplayer app for my friends.

*Srpski: uputstvo za objavljivanje je u [UPUTSTVO.md](UPUTSTVO.md), a pravila igre u `src/game/rules.ts`.*

**Live demo:** `https://YOUR-USER.github.io/fochouse/`

![Home](docs/pocetna.png)

## Features

- **Focus timer** with a relaxed mode (watch lectures in other apps) and a strict mode (leaving the window for more than 10 s burns the session). Session start and end are recorded by the server, so they can't be faked.
- **Economy:** 1 electricity per focused minute; wood, bricks and glass for completed 25/50/90-minute sessions; ×1.5 in strict mode; up to +20% for a daily streak.
- **House levels** (tent → wooden cabin → brick house → villa), then **parcels** with buildings that give bonuses (garden, solar farm, library) or points (pool, tennis court).
- **Legendary buildings** for big milestones: Pobednik, Golubac Fortress, Temple of Saint Sava, Avala Tower. The first player in a group gets a golden version.
- **Groups of up to 20** with an invite code, an isometric map that grows with every new parcel or member, zoom, and two leaderboards: hours per 3-month season (resets) and estate size (permanent). The top 3 of each season get trophies.
- **University tools:** countdown to the next three midterms/exams with readiness tracking, day-based tasks, a month calendar and a 30-day study chart.
- Username + password accounts (no email), light/dark theme, installable as a PWA, works offline.
- **Demo mode** with no backend: everything lives in the browser, with made-up friends to try the group features.

![Group map](docs/grupa.png)

## Tech

React 19 · TypeScript · Vite · Tailwind CSS · Supabase (Postgres, Auth, Row Level Security, PL/pgSQL functions) · Vitest + PGlite · GitHub Actions → GitHub Pages.

- All game rules live in one pure module (`src/game/rules.ts`), unit-tested.
- The same rules run on the server as PL/pgSQL functions (`supabase/schema.sql`). Clients can only read; every change (finishing a session, upgrading, buying a parcel) goes through a validated server function. The SQL is tested against a real in-memory Postgres (PGlite) with a stubbed auth layer.
- The isometric art is generated as SVG in code (`src/game/iso.ts`), so there are no image assets.
- One `Backend` interface with two implementations: `LocalBackend` (demo) and `SupabaseBackend`.

## Run

```bash
npm install
npm run dev          # http://localhost:5173 (demo mode)
npm test             # rules + database tests
npm run build        # production build in dist/
```

To use Supabase locally, copy `.env.example` to `.env.local` and fill in the URL and anon key.

## Structure

```
src/game/       rules, backends (demo + Supabase), SVG renderer, game state
src/pages/      Home, Focus, Estate (Moj posed), Group, University, Calendar, Settings, Login
src/components/ countdown, study chart, task list, game widgets
supabase/       schema.sql (tables, RLS, functions) + tests
```

## License

MIT
