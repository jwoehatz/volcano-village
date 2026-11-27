# Volcano Village

Gentle disaster-prep and rebuilding game for ages 5-8. A tropical island sits
below a friendly volcano; kids press big buttons to make lava flow, and the
focus is keeping everyone safe and helping the village recover. Tone:
preparation, teamwork, restoration — never destruction.

**Status:** Slices 1, 2a, 2b and helpers built — three big buttons. ERUPT makes
lava, HELP! sends a construction vehicle to build a wall and a firetruck to
spray the flow, GO TO SAFETY moves villagers and animals to the hill, and the
village rebuilds afterward.

Screenshots: shots/ — 10 JPEGs (01-idle … 08-helpers-build, 09-lava-flow, 10-embers), regenerate with `node shots/capture.mjs`.

**Scale-up pass:** cone peak lowered 500 → 320 px; all sprites drawn 1.8× with outlines; ERUPT now fires a vent flash, 12 lava-bomb embers (48-slot render-side pool) and a 0.5 s warm tint. See `PLAN-SCALEUP.md`.

## Files

- `index.html` — the game. Inline script, Canvas 2D, no dependencies, no build
  step. ~42.0 KB. Loads `lava-fx.js` with a relative `<script src>`.
- `lava-fx.js` — render-only lava fx (~6.1 KB, classic script, `window.LavaFX`):
  molten bands scrolling downslope, glowing front tongue, crust with fading
  cracks, wall pooling glow, and a 256-ember pool. It never writes sim state or
  uses sim RNG. Without it the game falls back to the old flat lava.
- `smoke.mjs` — headless behavioral smoke harness (node:vm + DOM stub, drives
  the sim through `window.__GAME__`). Run: `node smoke.mjs`.
- `PLAN-SLICE1.md` — slice 1 design doc: terrain, ERUPT, lava, cooling.
- `PLAN-SLICE2A.md` — slice 2a design doc: walls and firetrucks.
- `PLAN-SLICE2B.md` — slice 2b design doc: evacuation, houses, recovery.
- `PLAN-HELPERS.md` — helpers: construction vehicles build walls, merged HELP! button.
- `PLAN-SCALEUP.md` — visual scale-up: shorter cone, bigger art, eruption fx.
- `PLAN-LAVA-FX.md` — procedural lava flow + embers plan (S21-S23).
- `shots/capture.mjs` — reproducible Playwright screenshot capture (10 shots).

## How it works

- **Terrain** is a 1D height profile: 64 columns × 20 px, elevation in px
  above sea level. Volcano cone on the left (vent at column 6), jungle slope,
  village plain, safe hill (columns 54-58, uphill of the flow's natural stop),
  beach and sea on the right.
- **Lava** follows the height field by steepest descent: the front advances
  one column per 0.3 s toward the lower neighbor — visible discrete steps, not
  per-frame smoothing. The crater is a fork point: a seeded RNG (sfc32,
  forkable streams) decides per run whether a slower back-flank spill branches.
- **ERUPT** adds lava volume at the vent (immediate glow — one visible effect
  within ~1 s, the kid-clarity standard). No new lava 10 s after the last
  click; a countdown bar (no numbers) drains while the window is open.
- **Cooling:** each touched cell's heat decays from 1 to 0 over 9 s; below
  0.15 it renders as dark rock. Glowing head, cooling tail.
- **HELP!** dispatches helpers. A yellow construction vehicle drives from the
  village to a wall slot (3 fixed slots, columns 20, 32, 41; ahead of the lava
  front if it is flowing) and raises the wall over 1.5 s. Only a finished wall
  bumps the terrain so the lava re-traces around it. If the lava reaches the
  slot first, the vehicle turns around and goes home. If lava is flowing, the
  firetruck also drives to the front, sprays it to rock, and returns.
- **GO TO SAFETY** sends villagers and animals uphill to the safe hill.
  Houses the lava reaches become ruins or catch fire; after the flow cools,
  a recovery loop rebuilds the village and ends with the birds coming back.
- **Determinism kit (R10a):** fixed 100 ms sim step, sim separated from render
  (`stepSim()` is pure typed-array + scalar work, headless-runnable), same
  seed + same click sequence → identical state JSON.
- **Zero per-frame allocations (R10c):** the update loop touches only
  preallocated typed arrays and scalars.

## Controls

- **ERUPT** — more clicks = larger, longer flow.
- **HELP!** — helpers build a wall so the lava goes around, and spray the lava front until it turns to rock.
- **GO TO SAFETY** — move everyone to the safe hill.

## Smoke

```
node smoke.mjs
```

18 assertions (S0-S10, S9b, S11-S16), all passing. Slice 1 covers S0-S6 (labels, terrain,
erupt, stepped flow, 10s stop, cooling, determinism). Slice 2a adds S7-S10
(wall placement, lava goes around, truck dispatch, spray and return). Slice 2b
adds S11–S15 (villagers, evacuation, house ruins/fire, recovery). S9b (no-lava
trucks stay home) and S16 (draw() never throws) came from the 2026-11-27 review. The last line prints
`VOLCANO VILLAGE SMOKE OK`.

## Next

Screenshot capture for the README, then a clarity pass with kids.
