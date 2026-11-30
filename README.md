# Volcano Village

Gentle disaster-prep and rebuilding game for ages 5-8. A tropical island sits
below a friendly volcano; kids press big buttons to make lava flow, and the
focus is keeping everyone safe and helping the village recover. Tone:
preparation, teamwork, restoration — never destruction.

**Status:** Slices 1, 2a, 2b, helpers, lava accumulation and the BUILD/HELP
split built — four big buttons. ERUPT makes lava, BUILD sends the construction
vehicle to raise a wall, HELP! sends the firetruck to spray the flow, GO TO
SAFETY moves villagers and animals to the hill, and the village rebuilds
afterward. Cooled lava piles up as permanent raised ground that new flows
creep over.

Screenshots: shots/ — 18 JPEGs (01-idle … 10-embers, 11-cap-burst, 12-boil-over, 13-heli-rescue, 14-heli-arrive, 15-lava-pile, 16-tree-raised, 17-clear-site, 18-return-home), regenerate with `node shots/capture.mjs`. Portrait verification shots: `portrait-01-initial.jpg`, `portrait-02-erupt.jpg`, `portrait-03-truck.jpg` (390×844 phone viewport), regenerate with `node shots/capture-portrait.mjs`.

**Portrait mode (2026-11-30):** on portrait phones the game shows a 140×180
world-px camera crop of the same 320×180 landscape (full height, no squashing).
The camera eases toward the action — the lava front first, then the firetruck,
then the helicopter, else the village — and stays integer-snapped so the pixel
art stays crisp. The canvas is `aspect-ratio: 140/180`; the four buttons stack
vertically below it at 48 px touch height (key hints hidden). Landscape is
unchanged: camera off, full 320-px view.

**Pixel art (2026-11-27):** the game now renders true pixel art: a 320×180 back buffer scaled ×4 nearest-neighbour, a fixed 32-colour palette, sprites authored as code in `style/sprites.px.js`, and lava/embers drawn as 1 px palette rects with a Bayer-dithered glow. The brightest colour (`#fff6c8`) belongs to lava only. See `PLAN-PIXEL-ART.md`.

**Scale-up pass (superseded by pixel art):** cone peak lowered 500 → 320 px; all sprites drawn 1.8× with outlines; ERUPT now fires a vent flash, 12 lava-bomb embers (48-slot render-side pool) and a 0.5 s warm tint. See `PLAN-SCALEUP.md`.

## Files

Multi-file static bundle (the 250 KB single-file cap is waived). Relative paths
only; works from file:// and GitHub Pages with no server or build at runtime.

- `index.html` — the game. Inline script, Canvas 2D, no dependencies (~51 KB).
  Loads `sprites.js` then `lava-fx.js` with relative `<script src>`.
- `sprites.js` — generated: the 24 PNGs in `sprites/` as data URIs
  (`window.VVSprites`, ~8 KB). Data URIs keep the canvas readable under file://
  and avoid image requests. Preloaded before the first `draw()`.
- `sprites/*.png` — built sprite PNGs (24 files): sky backdrop,
  houses + ruin, palm + burnt palm, bush, villagers (2 shirts × 2 frames),
  goat (2 frames), bird, digger (2 poses), firetruck, rescue helicopter
  (2 rotor frames), wall, 3 button icons.
- `lava-fx.js` — render-only lava fx (~7 KB, classic script, `window.LavaFX`):
  heat ramp `h y M m C c` → cooled rock `R r`, scrolling 3-frame molten bands,
  pulsing front tongue, wall pooling, Bayer halo, and a 256-ember pool. It
  never writes sim state or uses sim RNG.
- `style/sprites.px.js` — source of truth for all art (pxl DSL). `style/sample.html`
  is the approved style sample; `style/build-sprites-js.mjs` regenerates `sprites.js`.
- `smoke.mjs` — headless behavioral smoke harness (node:vm + DOM stub, drives
  the sim through `window.__GAME__`). Run: `node smoke.mjs`.
- `shots/capture.mjs` — reproducible Playwright screenshot capture (18 shots).
- `shots/capture-portrait.mjs` — Playwright portrait capture (3 shots at
  390×844; needs `PLAYWRIGHT_DIR` and `CHROME` env vars, stops its server
  after capture).
- `shots/verify-pixels.mjs` — numeric pixel checks on the back buffer
  (colour count, off-palette pixels, lava-is-brightest).
- `PLAN-*.md` — design docs (slice 1, 2a, 2b, helpers, scale-up, lava fx, pixel art).
- `PUBLISH-CHECKLIST.md` — files and copy commands for the public repo.

Rebuild art:

```
/opt/homebrew/bin/node .agents/skills/pxl-pixel-art/bin/pxl.js build games/volcano-village/style/sprites.px.js --out <tmp> --no-preview
# copy <tmp>/scenes/sky.png and the used <tmp>/sprites/*.png into sprites/, then
node games/volcano-village/style/build-sprites-js.mjs
```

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
- **Lava accumulates:** when a cell cools, its molten depth bakes into a
  permanent `ground[]` berm (capped at 24 px). New eruptions route over the
  pristine terrain but can only advance where the raised surface lets them —
  so repeated eruptions pile the ground higher and later flows crest over
  earlier rock. A ruin sitting on a real berm (ground > 8 px) needs the
  construction vehicle to clear the site (scoop the ground flat) before the
  house can be rebuilt.
- **BUILD** dispatches the yellow digger to a wall slot (3 fixed slots,
  columns 20, 32, 41; ahead of the lava front if it is flowing) and raises
  the wall over 1.5 s. Only a finished wall bumps the terrain so the lava
  re-traces around it. If the lava reaches the slot first, the vehicle turns
  around and goes home.
- **HELP!** dispatches the firetruck: it drives to the front, sprays it to
  rock, and returns. Friendly no-op if there is no lava flowing.
- **GO TO SAFETY** sends villagers and animals uphill to the safe hill.
  Houses the lava reaches become ruins or catch fire; after the flow cools,
  a recovery loop rebuilds the village and ends with the birds coming back.
- **Determinism kit (R10a):** fixed 100 ms sim step, sim separated from render
  (`stepSim()` is pure typed-array + scalar work, headless-runnable), same
  seed + same click sequence → identical state JSON.
- **Zero per-frame allocations (R10c):** the update loop touches only
  preallocated typed arrays and scalars.

## Controls

- **ERUPT** (key: **Space**) — more clicks = larger, longer flow.
- **BUILD** (key: **B**) — send the construction vehicle to build a wall so the lava goes around.
- **HELP!** (key: **Right Shift**; Left Shift does nothing) — spray the lava front with the firetruck until it turns to rock.
- **GO TO SAFETY** — move everyone to the safe hill.

On portrait phones the same four buttons stack vertically under the camera
crop; the keyboard hints are hidden (touch only).

## The vent never stays stuck (PLAN-VENT.md)

- **Boil-over:** if the village-side outlet has crusted over, ERUPT makes lava
  bubble over the crater lip, wearing it down 4 px per event (12 px max), and
  a fresh flow runs down the same route.
- **Cap burst:** if both outlets are crusted, the vent is sealed. Each ERUPT
  cracks and glows the cap and puffs smoke; on the 3rd click the cap bursts
  into 8 fireballs that arc off-screen out to sea, then lava flows again.

## Rescue helicopter (PLAN-HELICOPTER.md)

- If the last intact house catches fire, a rescue helicopter flies in on its
  own (no button). It hovers over each burning house and drops water, so the
  house goes back to whole instead of a ruin. It also cools lava near the
  houses, then flies away. It comes at most once per eruption.

## Smoke

```
node smoke.mjs
```

56 assertions (S0-S54 plus S9b), all passing. Slice 1 covers S0-S6 (labels, terrain,
erupt, stepped flow, 10s stop, cooling, determinism). Slice 2a adds S7-S10
(wall placement, lava goes around, truck dispatch, spray and return). Slice 2b
adds S11-S15 (villagers, evacuation, house ruins/fire, recovery). S9b and S16
came from the 2026-11-27 review, S17-S20 from helpers, S21-S23 from lava fx, S24-S28 from the vent fix
(no permanent seal, cap burst, boil-over, 20-cycle soak, keys), S29-S34 from the
rescue helicopter (trigger, visible within 1 s, douse to intact, leave once per cycle,
determinism, 600-frame draw), S35-S42 from recovery bug fixes and the rebuild
button, S43-S47 from lava accumulation (berms pile higher, flows crest over
cooled rock, cooling bakes ground, replanted trees sit on berms, the vehicle
clears a berm-covered ruin before rebuild), and S48-S50 from the BUILD/HELP
split (BUILD dispatches only the builder, HELP only the truck, a BUILD wall
changes the lava route). S51-S54 cover portrait camera (resize switches the
canvas to the 140-px crop, camera tracks the lava front, eases without
stalling, and follows the truck when no lava is flowing).
The pixel-art port changed no assertion. The last line prints
`VOLCANO VILLAGE SMOKE OK`.

## Next

Kid-clarity pass (each button's effect visible within ~1s), then publish to the public Pages mirror.
