# Ski Doodle — Decision Log

Phase 1 skiing and painting were approved on 2026-11-30 (Point steering, 90% threshold,
scoring formula locked in as defaults).

Status: **Proposed** (awaiting creative-director approval) · **Approved** · **Superseded**.
Proposed decisions are implemented as defaults so they can be evaluated in the prototype, but
are easy to change.

| ID    | Decision | Status |
| ----- | -------- | ------ |
| D-001 | Custom Canvas 2D engine instead of Phaser | Approved (2026-11-30) |
| D-002 | Single-screen arena (480 × 336), no camera scrolling | Approved (2026-11-30) |
| D-003 | Default steering = "Point" (keys name a direction); "Carve" available for comparison | Approved (2026-11-30) |
| D-004 | Accuracy = correct / (required + 0.5 × stray), with a neutral tolerance band | Approved (2026-11-30) |
| D-005 | Flat snow canvas (no slope/gravity) | Approved (2026-11-30) |
| D-006 | Trees crash; rocks and small trees can be jumped; walls bounce | Approved (2026-11-30) |
| D-007 | Deterministic simulation with input-log replay | Approved (2026-11-30) |
| D-008 | Multiplayer service choice (Phase 3) | Open |
| D-009 | Placeholder art authored as code; bitmap font is original | Approved (2026-11-30) |
| D-010 | Smiley tuned for Tier 1: 12 px brush, 6 px lines, small eyes | Approved (2026-11-30) |
| D-011 | Post-match replays, shown one player at a time | Approved (format); speed/call-out details proposed |
| D-012 | Yeti crossings in every round (seeded, identical for all players) | Approved (2026-11-30) |
| D-013 | Shorter rounds: 60 s smiley, 1.8 s countdown, paint starts off | Approved (2026-11-30) |
| D-014 | Paint buckets switch colour instantly; eraser station; Q limited to the picture's colours | Approved (buckets, instant); rest proposed |
| D-015 | Finish gate: 90% opens it, skiing through stops the clock | Approved (CD idea) |
| D-016 | Leaderboard: 3 initials + 6-digit PIN; top 3 fastest + top 3 most accurate per picture; Yeti Hall of Shame | Approved; online on Supabase `tiny-mana-jams` (2026-12-01) |
| D-017 | Yeti hit erases the whole drawing; yeti meanders, pauses and charges | Approved (CD idea) |
| D-018 | Mobile-first: one responsive version, phone portrait + landscape | Approved (2026-12-01) |
| D-019 | Online multiplayer uses prod gen (procedurally generated) pictures | Approved direction (Phase 3) |

---

### D-001 — Custom Canvas 2D engine instead of Phaser
**Why:** the game needs pixel-exact rendering, a fixed timestep, and a simulation that runs
unchanged on a server for validation. Phaser's physics/scene layers don't help with any of that
and would couple the reusable skiing engine to a framework. The whole Phase 1 codebase is ~2.6k lines of TypeScript.
**Trade-off:** we build our own UI widgets and tweening. Revisit if Phase 2 UI grows heavy.

### D-002 — Single-screen arena
The whole picture is visible at all times, which keeps painting readable and fair.
Logical 480 × 360 screen, integer-scaled. **Alternative:** a larger scrolling canvas (more
SkiFree-like, but you can't see your whole drawing). Easy to change later (camera layer).

### D-003 — Steering scheme
- **Point (default):** WASD/arrows name a target direction (8-way); the skier carves toward it
  with speed-dependent turn rate. Intuitive for a top-down game; curves need key rolling.
- **Carve:** left/right rotate, up pushes, down snowplows. Holding a key draws a perfect arc
  whose radius depends on speed — great for circles, less intuitive at first.
Both are selectable in the tuning panel (`` ` ``). **Please try both and pick one** (or keep both
as an option).

### D-004 — Accuracy formula
`accuracy = correct / (required + strayWeight × stray)`, strayWeight 0.5, plus a `tolerance`
band (smiley: 8 px) around the picture where paint is neutral. Satisfies: whole-canvas painting
scores < 10%; wrong colour scores 0; slightly wobbly lines aren't punished. Threshold 90% default.

### D-005 — Flat canvas
The brief requires free movement in every direction; a downhill pull would fight that while
drawing. A subtle slope could return as a per-template or chaos-mode modifier.

### D-006 — Obstacles
SkiFree-style comedy without blocking the drawing: obstacles sit around the picture edges in
deterministic, template-defined positions. Crash = 0.9 s down + brief invulnerability.

### D-007 — Determinism
Fixed 60 Hz ticks, bitmask input per tick, table-based trig, no randomness in the sim. Proven by
`tests/round.test.ts` (replay reproduces the painting bit-for-bit). Enables server validation of
records without an authoritative real-time physics server.

### D-008 — Multiplayer service (OPEN — needs approval before Phase 3)
Options, all with a free tier / no mandatory recurring cost:
1. **Self-hosted Node WebSocket server** (e.g. Colyseus or plain `ws`) on a free/hobby host.
   Full control, authoritative replays. Hosting may cost a few $/month at scale.
2. **Supabase Realtime** (broadcast/presence) for rooms + an **Edge Function** to replay input
   logs for validation. One vendor with Phase 4 persistence; realtime limits on free tier.
3. **Cloudflare Durable Objects / PartyKit-style** rooms. Excellent latency; usage-based billing.
**Recommendation:** start with option 2 (single vendor, free tier), keep the room protocol
transport-agnostic so option 1 is a drop-in if limits bite. No paid service without approval.

### D-009 — Placeholder art
Sprites are text pixel-maps (`src/render/sprites/`) so they're easy to tweak and diff. The 5×7
bitmap font is original. All are placeholders tracked in ASSET_MANIFEST.md.

### D-010 — Smiley tuning
First pass (8 px lines, 10 px brush, large filled eyes) was nearly impossible to reach 90% —
following a line within ±1 px is too strict. Now: 6 px lines, 12 px brush (±3 px of slack for
full credit, ±5 px before penalties), eyes small enough to fill in one swipe.

### D-011 — Post-match replays (creative director's idea)
After a round, the gallery can play back **how** each painting was made: every skier re-runs
their round at the same time, side by side, trails appearing as they were skied, crashes,
wrong turns, the panicked last-second scribble and all.
**Why it's cheap:** rounds are deterministic (D-007). Each player's input log (~5 KB for 90 s)
replays the exact run, so no video and no extra multiplayer bandwidth are needed. The server
already needs these logs to validate results.
**Proposed details (awaiting approval):**
- **Approved:** replays are shown **one player at a time**, full-size, as a reveal from last
  place to first, each with the player's name and a live accuracy counter. (A side-by-side
  grid of all players was considered and deferred.)
- Plays automatically at 4× speed, with buttons for 1×, 2×, 4× and 8×, plus skip to the next player.
- Funny moments get call-outs: crashes ("WIPEOUT!"), the moment someone crossed 90%, and the
  longest stretch of stray paint.
- Replays can be exported as a GIF (Phase 2 gallery export).
- The solo practice results screen gets the same replay in Phase 2, before multiplayer exists.

### D-012 — Yeti crossings in every round (creative director's idea)
At random moments a yeti stomps straight across the canvas, through the picture. Touch it and
you're knocked over (it can't be jumped). It disrupts you mid-drawing. (Originally it did not erase paint;
superseded by D-017: a hit now erases your whole drawing.)
- **Every round, every mode** (CD decision), including standard Speed Sketch and record attempts.
- **Fair and deterministic:** timing and paths come from the round seed, so in multiplayer every
  player meets the same yeti at the same moment on the same path. Daily Doodle uses a date seed.
- Defaults: 2 crossings per round (never in the first 10 s), walking 55 px/s (a third of top
  speed), a blinking **YETI!** marker plus a growl **1.5 s before** it appears at that edge.
- Balance check: a non-dodging autopilot circling the face for 90 s got wiped out in 9 of 30
  seeded rounds, so it's a real but avoidable threat. Tunable in the dev panel.

### D-013 — Shorter rounds; paint starts off (creative director's feedback)
- The 90 s round felt way too long. The smiley's time limit is now **60 s** (each template still
  sets its own; the brief's 90 s default is superseded for Tier 1).
- The 3-2-1 countdown now takes **1.8 s** (0.6 s per number) instead of 3 s.
- Yetis stay at **2 crossings per round** (previously "per 90 s") so a shorter round keeps both.
- **Paint starts off.** Players press E where they want their first stroke, instead of leaving
  a stray line from the start position.

### D-014 — Paint buckets and the eraser (Phase 2, Batch A)
- **Approved by CD:** colour changes happen at paint buckets on the snow. **Instant** switch on
  contact (keeps play fast). Buckets must be skied through on the ground; jumping skips them.
- **Proposed:** every picture has one bucket per colour plus an **eraser station**; the eraser
  turns your brush into an eraser until you ski through a bucket again.
- **Proposed:** Q (practice only) cycles through the picture's own colours, not all eight.
- **Proposed:** pictures start with their first colour loaded. Tier 1 time limits 45–60 s,
  Tier 2 75 s (Flower 90 s); Tier 2 tolerance band 10 px.

### D-015 — Finish gate (creative director's idea)
Reaching the accuracy threshold no longer ends the round. It **opens the finish gate** (two
slalom flags at the top of the snow, "GATE OPEN!" banner, jingle); the clock stops when you ski
through it. You can keep painting first to raise accuracy: a speed-vs-accuracy choice that feeds
the two leaderboards. **Revised 2026-12-01 (CD bug report "finish line doesn't stop time"):** the
gate used to close whenever accuracy dipped below the threshold, so skiing up to it with paint on
(the trail counts as stray paint) closed it just before you arrived. Now, once open, the gate
**stays open**; only a yeti hit (which wipes your drawing) closes it. The paint trail still lowers
the accuracy recorded at the finish, and a "Tip: paint off on the way!" hint shows while paint is on.
**Revised again 2026-12-01 (CD decision):** the finish line **always ends the round** once you've
painted at least 20% (below that it flashes "Paint more first!", which stops accidental 0%
finishes, since the start position faces straight up at the gate). Finishes at 90%+ are ranked
("Masterpiece!"); below 90% the round ends as "Finished! Under 90%: not ranked". Flag colours:
grey = paint more first, red = finish unranked, green = 90%+ ranked. Templates may override the gate position (`finish`); default top centre.

### D-016 — Leaderboard and arcade profiles (creative director's idea; pulled forward from Phase 4)
- Players sign in with **3 initials + a 6-digit PIN**. New initials are claimed on first use;
  after that the PIN is required. Guests can play but aren't ranked.
- Per picture: **top 3 fastest** and **top 3 most accurate** (best run per player; only runs
  that crossed the finish gate count). Plus the all-time **Yeti Hall of Shame** (most yeti hits).
- Two backends: device-local (works now, no server) and **Supabase** (shared online). The SQL is
  in `supabase/migrations/`: tables locked behind RLS, access only through SECURITY DEFINER
  functions, bcrypt-hashed PINs, 5-strike lockout, per-player rate limit. Tested against a real
  Postgres (PGlite) before any deployment.
- **Approved and live (2026-12-01):** the migration is applied to the existing `tiny-mana-jams`
  Supabase project (free; adds only `skidoodle_*` tables/functions; nothing else touched). The
  public URL + publishable key are in `src/net/config.ts`. Verified end to end from a browser;
  test data removed.
- Known limitation: scores are client-reported until Phase 3 adds server-side replay validation.
  3-letter initials allow only 17,576 players (first come, first served).

### D-017 — Meaner, less predictable yeti (creative director's idea)
- A hit **erases your whole drawing** (tuning panel can soften to a 60 px chunk or none).
- Crossings happen at irregular moments (after 10 s, ≥ 8 s apart, not in the last 6 s).
- The yeti meanders toward and through the picture with a sway and sideways drift, sometimes
  **stops** to look around and sometimes **charges** at double speed (with a growl). Still
  seeded/deterministic, so every player in a round meets the same yeti.
- The crash/roar animation is kept as-is (CD: "love the crash yeti animation").

### D-018 — Mobile-first (APPROVED 2026-12-01)
CD direction: most players are on phones; every project must fit 9:16 portrait and landscape.
Desktop play is loved as-is. Proposal for Ski Doodle: **one responsive version**, not two.
Desktop stays exactly as it is; phones get touch controls and a layout per orientation:
- **Landscape phone:** the full arena fills the screen height; thumb controls sit in the side
  margins (left: 8-way joystick; right: Jump, Brake, Paint).
- **Portrait phone:** the full arena across the top at phone width (the whole picture stays
  visible, so no minimap needed), HUD below it, big thumb controls in the bottom half.
- Menus and the sign-in screen become tappable (on-screen letter/number pad).
- A scrolling world with a minimap fits the future SkiFree-style survival game better than this
  painting game, where seeing the whole picture is the point.

**Implemented (2026-12-01):**
- `src/ui/layout.ts` picks desktop / landscape / portrait. Desktop is unchanged (480×360,
  integer-scaled). Landscape keeps side panels at least 110 logical px wide; on less-wide screens
  the canvas grows taller so the game draws slightly smaller rather than covering it with
  buttons. Portrait puts the arena full-width on top and a big HUD + controls below.
- Thumb controls (`src/ui/touchControls.ts`) are drawn in the game's pixel style and produce
  the same InputFrame bits as the keyboard (determinism untouched). Multi-touch: steer and
  tap PAINT/JUMP/BRAKE at the same time.
- Every menu has a phone layout with big buttons (`src/ui/buttons.ts`); sign-in has an
  on-screen keypad. Mouse clicks work on those buttons too.
- Tested with real touch events on iPhone-sized portrait/landscape and iPad viewports.

### D-019 — Prod gen pictures for online multiplayer (creative director's direction)
**Glossary:** the CD uses **"prod gen"** to mean **procedurally generated**.
Online multiplayer matches should paint **prod gen pictures**: a fresh, seeded picture each
match (e.g. combinations of shapes and symbols), identical for every player in the room, plus
the hand-made library for regular rounds. Design to be detailed when Phase 3 starts; the existing
JSON shape format and round seeds already support it (generate a template from the match seed).
