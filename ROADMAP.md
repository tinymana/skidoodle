# Ski Doodle — Roadmap

Status key: ✅ done · 🟡 in progress / awaiting review · ⬜ not started

## Phase 1 — Core prototype ✅ (approved 2026-11-30)

- ✅ Snow canvas (single-screen arena)
- ✅ One playable skier (8 directions, crash, jump)
- ✅ Skiing physics: acceleration, momentum, friction, speed-dependent turning, slip
- ✅ Turning and snowplow braking
- ✅ Colored paint trails (8 colours, Q to cycle)
- ✅ Paint toggle (E); no paint while airborne
- ✅ Smiley-face template (data-driven JSON)
- ✅ Live accuracy calculation (deterministic masks)
- ✅ Countdown and timer
- ✅ Completion screen (target vs. painting, stats, personal best)
- ✅ Yeti crossings mid-round (D-012, added at CD request)
- ✅ Project website on GitHub Pages (home, play, dev notes)
- ✅ Extras for evaluation: dev tuning panel, two steering schemes, gamepad, placeholder SFX,
  pause, collisions with trees/rocks, deterministic replay, completability test

## Phase 2 — Arcade experience 🟡 (next)

- ✅ Finish gate, meaner yeti (erases your drawing), leaderboard with initials + PIN and the
  Yeti Hall of Shame (pulled forward from Phase 4; online via Supabase)
- ✅ Mobile-first: phone portrait + landscape layouts, thumb controls, tappable menus (D-018)
- ✅ Batch A: paint buckets + eraser station, 12 pictures (Tiers 1–2), picture-select menu,
  autopilot check for every picture

Still to do: original pixel-art assets · 8 selectable skiers · picture library Tiers 3–5 (18 more) ·
full title screen (menu, animated skiers, yeti) · sound & music ·
practice mode menu · post-match gallery with export · **replays of how each painting was skied
(D-011)** · remappable controls UI

## Phase 3 — Multiplayer ⬜

Prod gen (procedurally generated) pictures for online matches (D-019) ·
Private rooms · numeric PINs · 2–8 players · synchronized rounds · live progress ·
replays of every player, one at a time, in the post-match gallery ·
results · rematches · reconnection · server-validated scoring

## Phase 4 — Persistence ⬜

Profiles (name + PIN) · stats · personal & world records · global leaderboards ·
Daily Doodle · achievements · cosmetic unlocks

## Phase 5 — Expansion ⬜

Yeti Mayhem (chasing, paint-erasing yetis; basic crossings already exist) · Freestyle (with voting) · Precision · Mystery Doodle · tournaments ·
seasonal picture packs · additional environments
