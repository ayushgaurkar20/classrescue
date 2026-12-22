# ClassRescue

A full-stack **Next.js (App Router), TypeScript, and Tailwind CSS** web app for college timetable coordinators. Type any disruption in plain English and get:

- **`Understood:` summary** showing the exact entity and time window parsed (or a single clarifying question if anything is missing — zero unwanted changes)
- **Affected classes & reasons** at the top of the side panel, with **why other options were rejected** underneath each reason (including when an earlier fix breaks and is repaired)
- **Updated timetable grid** (time by batch) with old values struck through beside new ones (**amber** = changed/re-fixed, **red** = unfixed), ghost placeholders for moved slots, and mobile stacked cards
- **Ready-to-send student notice** formatted for the selected day & date with **Copy** and **WhatsApp** buttons
- **Undo last change** in the update log (restores earlier timetable, outages, affected list, understood summary, and notice)
- **Customize timetable & date switcher**: add/edit/remove lectures, custom time slots, batches, faculty, and rooms/labs with live clash/lab/outage blocking and per-date `localStorage` persistence
- **Independent code verification** & live free pool (both collapsed by default)

## Architecture

- **`POST /api/parse`** (`src/app/api/parse/route.ts`) — Server-only Gemini integration (`GEMINI_API_KEY` from `.env.local`, defaults to `gemini-2.5-flash`). Never exposes the key to the browser. Shows **`AI parser`** when Gemini responds, and logs + falls back to the deterministic rule parser (`src/lib/parser.ts`) only if Gemini is unconfigured or fails.
- **`POST /api/repair`** (`src/app/api/repair/route.ts`) — Deterministic backtracking solver (`src/lib/solver.ts`, zero AI). Enforces zero double-bookings, lab rooms, declared free pools, later-only moves, load balancing, earlier-fix repair, and independent verification (`verifyTimetable`).

## Local Setup

```bash
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY=your_key to .env.local
npm run dev
```

Open http://localhost:3000.

## Tests & Build

```bash
npm test           # Runs all 13 automated tests (including Tests 1-5 + "post 11" + safety invariants)
npm run typecheck  # tsc --noEmit
npm run build      # Production Next.js build
```

### Demo Sequence (from Reset)
1. `"Patil sir is on leave after 11"` → Deshmukh takes `SY-B DSA` (`11-12`, `302`)
2. `"Lab 2 PCs are down today"` → `SY-A DBMS Lab` moves to `Lab 1`, `12-1`
3. `"Deshmukh is absent today"` → Earlier fix repaired with `Joshi`
4. `"Joshi is also absent today"` → `SY-B DSA` and `SY-B Maths` flagged unfixed
5. After **Reset**, `"Patil sir is on leave"` → Asks for the time period
- Extra phrasing check: `"Patil sir won't be there post 11"` → Same result as Test 1

## Deploy to Vercel

1. Push this repo to GitHub.
2. Go to https://vercel.com/new and import the repository (Framework: **Next.js**).
3. Expand **Environment Variables** and add:
   - Key: `GEMINI_API_KEY`
   - Value: your key from https://aistudio.google.com/app/apikey
   - Environments: **Production**, **Preview**, **Development**
4. Click **Deploy**.
   *(If adding the key after deploy: Project → **Settings** → **Environment Variables** → add `GEMINI_API_KEY` → **Deployments** → **Redeploy**.)*
