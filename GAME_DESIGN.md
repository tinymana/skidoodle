# Ski Doodle — Game Design

Living design document. Approved mechanics must not change silently: propose changes in
[DECISIONS.md](DECISIONS.md) first.

## Pillars

1. **Painting with your skis must be fun.** Immediate, satisfying, slightly chaotic.
2. **Speed vs. accuracy.** Going fast widens your turns and wobbles your lines.
3. **Short, replayable, competitive.** 60-second rounds, instant retry, records.
4. **Early-90s PC look.** White snow, tiny outlined sprites, bitmap text, bright crayon colours.

## Core loop (Speed Sketch, Phase 1 = solo practice)

1. Target picture shown as a faint dithered guide on the snow canvas.
2. Quick 3-2-1 countdown (1.8 s, a beep per number), then GO. **Paint starts off**: press E
   where you want your first stroke to begin.
3. Ski over the guide to paint it. Live accuracy + timer in the HUD.
4. Reach the threshold (default **90%**) → the **finish gate** opens at the top of the snow.
   Ski through it to stop the clock (or keep painting first to raise accuracy). Once open it
   stays open (only a yeti hit closes it); turn paint off on the way up to protect your accuracy.
5. Otherwise the round ends at the time limit (smiley: **60 s**; each template sets its own).
6. Results panel: target vs. your painting, time, accuracy, coverage, stray paint, best time.

## Skiing (implemented)

All values are tunable live in the dev tuning panel (`` ` ``) and defined in `src/ski/params.ts`.

| Mechanic            | Behaviour                                                                    |
| ------------------- | ---------------------------------------------------------------------------- |
| Acceleration        | Holding a direction pushes along the skier's heading (260 px/s², max 190 px/s) |
| Momentum / friction | Releasing keys glides with gentle friction                                   |
| Turning             | Heading rotates toward the input at `turnRateMax / (1 + speed/turnSpeedRef)` → turning radius grows with speed |
| Slip                | Sideways velocity decays by `grip`, leaving a short drift after turns        |
| Hard carve          | Asking for >75° change scrubs speed instead of pushing, enabling U-turns     |
| Snowplow            | Shift: strong braking + 1.6× turn rate (tight turns for details)             |
| Jump                | Space: 0.55 s airtime, no paint, reduced steering; clears rocks/small trees  |
| Collisions          | Trees crash you (0.9 s down, then a brief invulnerable blink); arena walls bounce |
| Movement            | Free in all directions on a flat canvas — no forced downhill                 |
| Sprites             | 8 facing directions + crash pose                                             |

## Painting (implemented)

- The skis lay a continuous trail (stamped along the path every half cell — no gaps at any speed).
- Paint starts **off** each round. **E** toggles paint; jumping never paints. A dotted brush ring shows where you'd paint while off/airborne.
- 8 colours: red, blue, green, yellow, orange, purple, pink, black. **Q** cycles through the picture's colours in practice.
- Brush width comes from the template (smiley: 12 px), adjustable in the tuning panel.
- Trails stay for the whole round. Paint later in the round overwrites earlier paint.
- **Paint buckets** sit on the snow around the picture, one per colour the picture needs. Ski
  through one (on the ground) and your skis switch to that colour **instantly** (D-014).
  Jumping over a bucket doesn't pick it up.
- The **eraser station** (a pink-and-blue eraser) turns your skis into an eraser: painting
  removes paint, so you can fix mistakes. Ski through a bucket to paint again.

## Accuracy scoring (implemented)

Scoring uses logical masks on a fixed **240 × 168 grid of 2 × 2 px cells** — independent of screen
size, frame rate and device speed. The visual paint layer is a separate, cosmetic mirror.

Each template is rasterised into:
- **target**: required colour per cell;
- **tolerance**: a neutral band (`tolerance` px) around the picture where paint is not penalised.

```
correct  = target cells painted the right colour
stray    = paint outside picture+tolerance, plus target cells in the wrong colour
accuracy = correct / (required + strayWeight × stray)      strayWeight default 0.5
```

- Painting the whole canvas → coverage 100% but accuracy < 10%.
- Wrong colour earns nothing and counts as stray.
- Threshold is configurable (global setting, per-template override).

**Feasibility check:** `tests/completable.test.ts` runs an autopilot using only the normal 8-way
inputs. At ~60 px/s it completes the smiley at 90% in ~18 s; rushing at 130 px/s drops it below
80%. That's the intended speed-vs-accuracy tension. Humans should land around 30–60 s.

## Picture library (12 of 30)

| Tier | Pictures | Colours | Time |
| ---- | -------- | ------- | ---- |
| 1 Beginner | Smiley Face, Heart, Star, Circle, Lightning Bolt, Triangle | 1 each | 45–60 s |
| 2 Easy | Christmas Tree, Snowman, Mushroom, Flower, Ice Cream Cone, Umbrella | 2–3 each | 75–90 s |

Practice starts with a picture-select screen (thumbnail, tier, colours, time limit, best time).
Every picture is checked by `tests/templates.test.ts`: buckets, trees and the start position are
clear of the picture, every colour has a bucket, and an autopilot using normal inputs (visiting
buckets and touching up missed spots) reaches 90% within the time limit. Autopilot times: Tier 1
12–20 s, Tier 2 29–45 s. Players should take roughly 2–3× as long.

## Picture templates (data-driven)

Templates are JSON files in `src/templates/data/`. Dropping a new file in that folder adds the
picture — no engine changes. Fields:

| Field        | Meaning                                                             |
| ------------ | ------------------------------------------------------------------- |
| `id`, `name` | Identity                                                            |
| `tier`       | 1 Beginner … 5 Expert                                               |
| `timeLimit`  | Suggested round length (s)                                          |
| `threshold`  | Optional accuracy override (0–1)                                    |
| `brushWidth` | Ski trail width (px)                                                |
| `tolerance`  | Neutral band around the picture (px)                                |
| `colors`     | Colours used; the first is the starting colour                      |
| `stations`   | Paint stations `{color, x, y}` (Phase 2)                            |
| `obstacles`  | `{kind: tree|smalltree|rock, x, y}`                                 |
| `spawn`      | `{x, y, headingDeg}`                                                |
| `shapes`     | Vector shapes: `ring`, `disc`, `ellipse`, `line` (polyline), `polygon`, `rect`; later shapes draw over earlier ones |

Coordinates are arena pixels (480 × 336). Templates are validated at load
(`src/templates/validate.ts`).

**Authoring guidance (from Phase 1 and 2 testing):** keep outline widths about half the brush width,
and size filled areas so one or two passes fill them at Tier 1–2. Small filled shapes demand very
slow, tight turns. Don't let shapes of different colours touch (overlaps count as wrong-colour
paint). Keep the picture inside about x 110–370, y 40–300 so the edges stay free for buckets,
trees and the start. Tier 2 uses a 10 px tolerance band (Tier 1: 8 px). Dense pictures with many
tiny dots (e.g. snowman buttons) were cut back after autopilot testing.

## Yeti crossings (implemented — D-012)

Twice per round, at irregular moments (after 10 s, at least 8 s apart), a yeti wanders across
the arena and through the picture: it sways, drifts sideways, sometimes stops and sometimes
charges at double speed. A blinking **YETI!** marker and a growl show where it will appear 1.5 s
ahead. Touching it knocks you over (ROAR!) and **erases your whole drawing** (D-017); it can't be
jumped. Timing and paths come from the round seed, so every player in a round sees the same
yeti. The results screen counts **Yeti wipeouts**. Tunable: crossings per round, walking speed.

## Phones and tablets (implemented — D-018)

One game for every screen. On touch devices:
- **Portrait:** the whole snow canvas across the top, a big HUD (time, accuracy, paint) under
  it, and thumb controls at the bottom: joystick on the left; PAINT, JUMP, BRAKE on the right;
  pause top-right.
- **Landscape:** the whole canvas in the middle, joystick on the left panel, buttons on the
  right panel, time and accuracy at the top of the panels.
- Menus, sign-in (on-screen keypad), results and pause all have big tappable buttons.
Desktop keeps the original keyboard/gamepad layout exactly.

## Leaderboard (implemented — D-016)

Sign in with 3 initials and a 6-digit PIN (Esc plays as a guest, unranked). Each picture keeps a
**top 3 fastest** and **top 3 most accurate** (best run per player, finish-gate runs only), shown
in the picture menu and announced on the results screen ("TOP 3! #1 FASTEST"). **H** in the menu
opens the **Yeti Hall of Shame**. Boards are shared online (Supabase).

## Replays (planned — D-011)

The post-match gallery replays every player's run, **one player at a time** as a reveal from
last place to first, sped up, so you can watch each painting being skied. Built on the deterministic input logs, so a replay is exact and tiny.

## Not yet implemented (by design)

Multiplayer, title-screen menu, picture library, game modes other than practice, profiles, gallery
export, yetis — see [ROADMAP.md](ROADMAP.md). These wait until the skiing and painting feel is approved.
