# Changelog

## [Unreleased]

### Changed
- The finish line now always ends the round (once 20% is painted). 90%+ finishes are ranked;
  lower finishes end as "Finished! Under 90%: not ranked". Flags show grey / red / green.

### Fixed
- The finish gate could close just before you reached it if paint was still on (the trail
  lowered accuracy below 90%), so the clock never stopped. The gate now stays open once
  reached; only a yeti hit closes it. Added a "paint off on the way" tip.
- On phones, the title screen now starts on any tap.

### Added
- Phones and tablets: portrait and landscape layouts, on-screen joystick + PAINT/JUMP/BRAKE/pause,
  big HUD in portrait, tappable menus, on-screen keypad for sign-in. Desktop unchanged (D-018).
- The leaderboard is now online and shared (Supabase project `tiny-mana-jams`).
- Finish gate: reaching 90% opens it; skiing through it stops the clock (D-015).
- Leaderboard: sign in with 3 initials + 6-digit PIN; top 3 fastest and most accurate per
  picture in the menu; results announce top-3 places; Yeti Hall of Shame (H) (D-016).
  Device-local now; Supabase backend and SQL migration ready for approval.
- Yeti hits erase your drawing; the yeti now meanders, pauses and charges at irregular moments (D-017).
- Mobile-first studio rule added to CLAUDE.md; mobile approach proposed (D-018).
- Phase 2 Batch A: paint buckets (instant colour switch) and an eraser station on every picture.
- 11 new pictures: Heart, Star, Circle, Lightning Bolt, Triangle (Tier 1); Christmas Tree,
  Snowman, Mushroom, Flower, Ice Cream Cone, Umbrella (Tier 2).
- Picture-select menu for practice (thumbnail, tier, colours, time limit, best time).
- Autopilot route planner that checks every picture is completable, including bucket trips and
  touch-ups; layout checks keep buckets, trees and the start clear of each picture.
- Yeti crossings: twice per 90 s round a yeti walks through the picture; touching it knocks you
  over. Seeded and deterministic (same yeti for every player), with a YETI! warning and growl
  1.5 s ahead, ROAR! on contact, and a "Yeti wipeouts" stat. Tunable in the dev panel.
- Rounds now carry a seed (part of replays and future multiplayer/daily rounds).
- Generic moving-hazard collisions in the skiing engine.

### Changed
- Smiley round shortened from 90 s to 60 s; 3-2-1 countdown sped up from 3 s to 1.8 s (D-013).
- Paint now starts off each round; press E to begin painting (D-013).
- Yeti crossings are now set per round (default 2) instead of per 90 s.
- Q now cycles through the current picture's colours only.
- After a round, Esc returns to the picture menu.
- Project website for GitHub Pages: home page, playable game at `/play/`, and a dev-notes viewer
  (`/notes/`) that renders the `devlog/` entries and project docs.
- GitHub Actions workflow to test, build and deploy the site on every push to `main`.
- First dev-log entry (Phase 1 prototype).

### Planned
- Post-match replays of how each painting was skied (D-011, creative director's idea).

### Changed
- The game page moved from `/` to `/play/`.

## [0.1.0] — Phase 1 prototype

### Added
- Project scaffold: TypeScript, Vite, Vitest; governance docs.
- Fixed 60 Hz simulation loop; deterministic trig; keyboard + standard gamepad input.
- Skiing physics: acceleration, momentum, glide friction, speed-dependent turning, sideways slip,
  hard-carve speed scrub, snowplow braking, jumping, tree/rock collisions with crash recovery,
  wall bounce. Two steering schemes (Point, Carve).
- Logical paint grid with continuous stroke stamping; 8 colours; paint toggle; colour cycling.
- Deterministic, incremental accuracy scoring with tolerance band and wrong-colour handling.
- Data-driven picture templates (JSON) with validation; Smiley Face template.
- Speed Sketch practice round: countdown, timer, live accuracy, 90% finish, time-up, results with
  target vs. painting preview, personal best (localStorage), pause, instant retry.
- Placeholder pixel-art skier/trees/rocks, original bitmap font, synthesised SFX.
- Start screen with controls; dev tuning panel; dev sprite preview page.
- Tests: physics, scoring, templates, round flow, deterministic replay, completability autopilot.
