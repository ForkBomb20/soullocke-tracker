# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Soullocke Tracker — the ultimate soullocke companion website. Combines:
1. **Run Tracker**: Real-time multi-player soullocke run tracking (timeline, box, summary views) with soul-linking, drag-and-drop, Pokemon per route
2. **Battle Tools**: Damage calculator, matchup tool, catch rate calculator, type effectiveness chart, learnset viewer — all gen-accurate (Gen I–IX)

## Running

```bash
npm run dev    # Dev server at localhost:3000
npm run build  # Production build
npm run lint   # ESLint
```

Requires `.env.local` with Firebase config (see `.env.local.example`).

## Stack

- Next.js 14 (App Router) + TypeScript + Tailwind CSS
- Firebase Realtime Database (shared run state, no auth — URL-based access)
- @dnd-kit for drag-and-drop (box view)
- PokeAPI v2 for all Pokemon data (client-side fetching with in-memory cache)

## Architecture

```
src/
  app/
    page.tsx                  # Home — create/join run
    run/[runId]/page.tsx      # Run tracker (timeline/box/summary tabs)
    tools/
      calc/page.tsx           # Damage calculator
      matchup/page.tsx        # Head-to-head matchup
      catch/page.tsx          # Catch rate calculator
      types/page.tsx          # Type effectiveness checker
      learnset/page.tsx       # Level-up moves table
  lib/
    firebase.ts               # Firebase init
    runs.ts                   # CRUD operations for runs (Firebase)
    pokeapi.ts                # PokeAPI client with caching + TS types
    damage.ts                 # Gen-accurate damage formulas (ported from Discord bot)
    catch.ts                  # Gen-accurate catch rate formulas (ported from Discord bot)
  types/
    run.ts                    # Run, Pokemon, Player, Location types
  hooks/
    useRun.ts                 # Real-time run subscription hook
  components/
    tracker/
      TimelineView.tsx        # Locations × Players table with pokemon chips
      BoxView.tsx             # Team/Box/Daycare/Grave with move controls
      SummaryView.tsx         # Per-player team summary + stats
    tools/                    # Shared tool components (if extracted)
    ui/                       # Generic UI components
```

## Key Design Decisions

- **No auth**: Runs are accessed by URL. Anyone with the URL can view/edit (same as reference app soullocke.vercel.app).
- **Soul-linking**: Pokemon caught at same location share a `soulLink` UUID. Death propagates to all linked partners (atomic multi-path Firebase update).
- **Gen-accurate formulas**: Damage calc matches Pokemon Showdown. Key details:
  - Gen I–II: base→STAB→type(per-type floor)→random(217-255/255)
  - Gen III–IV: base→random(85-100/100)→STAB(floor)→type(per-type floor)
  - Gen V+: base→random(85-100/100)→STAB(pokeRound)→type(per-type floor)
  - Physical/special split by type in Gen 1-3, by move category Gen 4+
- **Client-side PokeAPI**: All Pokemon data fetched from browser with in-memory cache. No backend API needed for tools.
- **Blank set**: Calcs assume 31 IVs, 0 EVs, neutral nature (nuzlocke standard).

## TODO

- [ ] Wire up Firebase project (create Realtime Database, add config to .env.local)
- [ ] Add drag-and-drop to BoxView with @dnd-kit
- [ ] Add drag-reorder to Timeline locations
- [ ] Past types support (gen-aware typing for older gens)
- [ ] Evolution chain tool page
- [ ] Abilities tool page
- [ ] Stats tool page (base stat bar chart)
- [ ] Mobile responsive polish
- [ ] Deploy to Vercel
