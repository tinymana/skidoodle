# Ski Doodle — Architecture

## Stack

- **TypeScript** (strict) + **Vite** (dev server/bundler) + **Vitest** (tests).
- **HTML5 Canvas 2D**, custom lightweight engine — no game framework (see DECISIONS D-001).
- No runtime dependencies. No paid services.

## Principles

1. **Deterministic simulation.** A round is a pure function of *(template, params, input log)*.
   Fixed 60 Hz timestep, inputs as one bitmask per tick, no `Math.random` in the sim, and
   custom table-based trig (`engine/dmath.ts`) because `Math.sin/cos/atan2` can differ between
   JS engines. This enables replays and **server-side replay validation** of competitive results.
2. **Logic ≠ rendering.** Scoring reads only the logical paint grid; rendering mirrors it.
3. **Reusable skiing engine.** `src/ski/` knows nothing about painting or rendering, so it can
   drive a future SkiFree × Oregon Trail survival game.
4. **Data-driven content.** Pictures are JSON; colours are indexed data.

## Module map

```
src/
  engine/        loop.ts (fixed timestep) · input.ts (keys/gamepad → InputFrame bitmask)
                 dmath.ts (deterministic trig) · rng.ts (seeded PRNG, hashes)
  ski/           physics.ts (SkierState, stepSkier, steering schemes) · params.ts (tuning)
                 collision.ts (arena, obstacles, jumpability)
  paint/         grid.ts (logical PaintGrid, stamping) · scoring.ts (incremental Scorer)
                 palette.ts (8 colours)
  templates/     types.ts · rasterize.ts (shapes → masks) · validate.ts · registry.ts
                 data/*.json (pictures)
  game/          round.ts (pure Speed Sketch round + replay) · playScene.ts · titleScene.ts
                 settings.ts (tunable settings, personal bests) · constants.ts
  render/        font.ts (original 5×7 bitmap font) · paintLayer.ts (visual paint, guide)
                 ui.ts (retro panels/bars) · sprites/ (text-authored pixel sprites)
  audio/         sfx.ts (synthesised WebAudio placeholder SFX)
  net/           leaderboard.ts (types, profile) · localBackend.ts · supabaseBackend.ts (RPC via fetch)
                 config.ts (online settings) · index.ts (picks the backend)
  dev/           tuningPanel.ts (prototype-only live tuning)
  ui/            layout.ts (desktop/landscape/portrait) · touchControls.ts (joystick + buttons)
                 buttons.ts (tappable retro buttons) · playTouch.ts (phone HUD/results/pause)
  site/          site.css · notes.ts (Markdown dev-notes viewer) · img/ (screenshots)
  main.ts        bootstrap, scene switching, integer canvas scaling
index.html       website home · play/index.html (game) · notes/index.html (dev notes)
devlog/          dated Markdown dev-log entries shown on the website
supabase/        migrations/ (leaderboard schema + locked-down RPC functions)
.github/         workflows/pages.yml (test, build, deploy to GitHub Pages)
tests/           unit, simulation, determinism and completability tests
dev/sprites.html dev-only asset preview page
```

## Data flow per tick

```
keyboard/gamepad ─► InputCollector.poll() ─► InputFrame (bitmask)
                                              │
                Round.step(frame) ────────────┤
                  ├─ stepSkier()  (ski/)      │  recorded in round.inputLog
                  ├─ PaintGrid.stampSegment() ─► cell change events ─► Scorer (counts)
                  │                                                 └► PaintLayer (pixels)
                  └─ threshold / time limit checks → phase + events (audio/FX)
render(): snow → guide → paint layer → depth-sorted sprites → particles → HUD/overlays
```

## Website

Vite multi-page build (`vite.config.ts`): home, `/play/`, `/notes/`. `base: './'` keeps every URL
relative so the site works under GitHub Pages' `/skidoodle/` sub-path. The notes page bundles
`devlog/*.md` and the root docs at build time and renders them with `marked` (dev dependency,
MIT) — no server, no runtime fetches.

## Mobile layout

`computeLayout()` (src/ui/layout.ts) chooses the logical canvas size from the window and touch
capability; CSS scales it. Scenes keep their desktop `render()` and add `renderTouch()` for phone
layouts. Pointer events (touch or mouse) go first to the on-screen controls during play, then to
the immediate-mode button registry. `?touch=1` forces phone mode on desktop; `?lb=local` forces
the device-local leaderboard (used by automated tests).

## Resolution

Logical screen 480 × 360 (24 px HUD + 480 × 336 arena), integer-scaled with
`image-rendering: pixelated`. Gameplay and scoring never depend on the display size.

## Planned (not built)

- **Multiplayer (Phase 3):** authoritative room service. Because rounds are deterministic and
  players don't interact in Speed Sketch, clients can stream input logs; the server replays them
  to validate times and accuracy. Service choice awaits approval (DECISIONS D-008).
- **Persistence (Phase 4):** Supabase (free tier) for profiles, stats, leaderboards, Daily Doodle.
