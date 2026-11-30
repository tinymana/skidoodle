# Phase 1 prototype is playable

**Date:** 2026-11-30 · **Phase:** 1 — core prototype

The first playable build is up. You can ski around a white snow canvas, leave a coloured trail,
and recreate a smiley face against a 90-second clock.

## What's in
- Skiing physics: momentum, glide, turns that widen with speed, a little sideways slide,
  snowplow braking, jumps, tree crashes, wall bounces.
- Painting: continuous trails, 8 colours, paint toggle (E), no paint while airborne.
- Live accuracy scoring on a fixed grid; finish at 90%.
- Countdown, timer, results screen with target vs. painting and a saved best time.
- A tuning panel (backtick key) to adjust the feel live.

## What testing taught us
An autopilot that only uses the normal 8-way keys could barely reach 67% on the first smiley.
Lines were 8 px wide with a 10 px brush, so full credit meant staying within 1 px of the line.
After widening the brush to 12 px, thinning lines to 6 px and shrinking the eyes, it finishes in
about 18 s. Skiing carefully at 60 px/s scores ~93%; rushing at 130 px/s drops to ~49%. That
speed-versus-accuracy tension is the heart of the game.

## Open questions
- **Steering:** "Point" (keys name a direction) vs. "Carve" (left/right rotate). Try both in the
  tuning panel.
- **Multiplayer service** for Phase 3 — see the [decision log](DECISIONS.md).

## Adding a note
Drop a Markdown file named `YYYY-MM-DD-title.md` into the `devlog/` folder and push. The first
`# heading` becomes the title in the sidebar.
