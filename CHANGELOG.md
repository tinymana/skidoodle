# Changelog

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
