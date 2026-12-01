# Ski Doodle — Asset Manifest

All current assets are **original placeholders** created for the Phase 1 prototype.
Master visual reference: `public/reference/title-reference.png` (supplied by the creative director).

## In use (placeholder)

| Asset | Location | Notes |
| ----- | -------- | ----- |
| Skier, 8 directions + crash (16×19) | `src/render/sprites/skier.ts` | Palette-swappable (hat/jacket/pants/skis/hair/skin). 5 authored poses + mirrors |
| Evergreen tree, small tree, rock | `src/render/sprites/props.ts` | |
| 5×7 bitmap font (A–Z, a–z, 0–9, punctuation) | `src/render/font.ts` | Original |
| Logo | `src/game/titleScene.ts` | Bitmap-font text + painted streak; to be replaced |
| Paint palette (8 colours + shades + guide tints) | `src/paint/palette.ts` | |
| Paint bucket (palette-swapped, 8 colours), eraser station | `src/render/sprites/stations.ts` | Placeholder |
| 11 new picture templates (Tiers 1–2) | `src/templates/data/` | Original designs |
| Finish gate (slalom flags, chequered line), drawn in code | `src/game/playScene.ts` | Placeholder |
| Touch controls: joystick + buttons, drawn in code (pixel style) | `src/ui/touchControls.ts` | Placeholder |
| SFX: gate open jingle | `src/audio/sfx.ts` | Synthesised |
| SFX: bucket splash | `src/audio/sfx.ts` | Synthesised |
| Yeti: 2 walk frames + roar (22×26), mirrored | `src/render/sprites/yeti.ts` | Comedic placeholder |
| SFX: yeti growl (warning), yeti roar (hit) | `src/audio/sfx.ts` | Synthesised |
| SFX: countdown, go, jump, land, crash, wall bonk, paint on/off, colour, finish jingle, record fanfare, time-up, ski scrape | `src/audio/sfx.ts` | Synthesised at runtime (WebAudio), no samples |

## Required production artwork (Phase 2+)

| Asset | Phase | Status |
| ----- | ----- | ------ |
| Ski Doodle logo (per reference: blue brush lettering, pink/yellow streak) | 2 | Needed |
| 8 original selectable skiers: 8 directions, snowplow, jump, crash, celebrate, portrait | 2 | Needed |
| Trees (2–3 sizes), rocks, snowmen, ice patches | 2 | Needed |
| Paint stations (8 colours) + eraser station — production art | 2 | Placeholder in use |
| Yeti: walk, chase, roar, erase animation | 2/5 | Needed |
| Snowboarder and wandering animals | 5 | Needed |
| Title screen background skiers with paint trails | 2 | Needed |
| UI: menu box, cursor, buttons, gallery frames, medals/record badges | 2 | Needed |
| 30 picture templates (5 tiers) as JSON | 2 | 12 of 30 (Tiers 1–2 done) |
| Music: lighthearted arcade loop(s), menu theme | 2 | Needed |
| Produced SFX (paint splash, yeti growl, etc.) | 2 | Needed |

All production assets must be original or appropriately licensed; record source and licence here.
