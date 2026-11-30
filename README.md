# Ski Doodle

**Paint the snow with your skis!** — an original browser party game by **Tiny Mana Studios**.

Ski around a white snow canvas. Your skis leave crayon-coloured trails. Recreate the target
picture faster and more accurately than everyone else. Inspired by early-90s PC skiing games,
Mario Paint-style creativity and Track & Field-style short competitive events.

> **Status: Phase 1 — core prototype.** A single-player practice round: ski, paint and recreate a
> smiley face against the clock. Multiplayer, the picture library and production art come later
> (see [ROADMAP.md](ROADMAP.md)).

## Play it locally

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Vite dev server with hot reload                     |
| `npm run build`     | Type-check + production build into `dist/`          |
| `npm run preview`   | Serve the production build                          |
| `npm test`          | Unit + simulation tests (Vitest)                    |
| `npm run typecheck` | TypeScript only                                     |

Dev-only sprite/font preview: `npm run dev`, then open `/dev/sprites.html`.

## Controls (provisional — under evaluation)

| Key                 | Action                                   |
| ------------------- | ---------------------------------------- |
| WASD / Arrow keys   | Steer and push                           |
| Shift               | Snowplow brake                           |
| Space               | Jump (no paint while airborne)           |
| E                   | Paint on / off                           |
| Q                   | Cycle paint colour (practice)            |
| P / Esc             | Pause / quit to title                    |
| M                   | Mute                                     |
| \` (backtick)       | Developer tuning panel                   |

Gamepad (standard mapping): stick/d-pad steer, A jump, B or RT brake, X paint toggle,
Y colour, Start pause/start.

Two steering schemes can be compared in the tuning panel: **Point** (default — keys name the
direction you want to ski) and **Carve** (left/right rotate, up pushes, down snowplows).

## Project docs

- [GAME_DESIGN.md](GAME_DESIGN.md) — mechanics, scoring and template format
- [ARCHITECTURE.md](ARCHITECTURE.md) — module layout and technical decisions
- [ROADMAP.md](ROADMAP.md) — phase plan and status
- [DECISIONS.md](DECISIONS.md) — decision log (incl. items awaiting approval)
- [ASSET_MANIFEST.md](ASSET_MANIFEST.md) — placeholder assets and required production art
- [CHANGELOG.md](CHANGELOG.md)
- [CLAUDE.md](CLAUDE.md) — working rules for AI-assisted development

`public/reference/title-reference.png` is the master visual reference supplied by the creative director.

© Tiny Mana Studios. All rights reserved.
