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
npm run dev        # site: http://localhost:5173 · game: http://localhost:5173/play/
```

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Vite dev server with hot reload                     |
| `npm run build`     | Type-check + production build into `dist/`          |
| `npm run preview`   | Serve the production build                          |
| `npm test`          | Unit + simulation tests (Vitest)                    |
| `npm run typecheck` | TypeScript only                                     |

## Website (GitHub Pages)

The project website has three pages:

| Page | Source | Contents |
| ---- | ------ | -------- |
| `/` | `index.html` | Home: about the game, screenshots, controls |
| `/play/` | `play/index.html` | The playable game |
| `/notes/` | `notes/index.html` + `src/site/notes.ts` | Dev log + project docs, rendered from Markdown |

**Writing a dev note:** add `devlog/YYYY-MM-DD-short-title.md` (its first `# heading` is the title)
and push. The project docs (roadmap, design, decisions…) appear automatically from the root `.md` files.

**Deploying:** `.github/workflows/pages.yml` tests, builds and publishes `dist/` on every push to
`main`. One-time setup: in the GitHub repo go to **Settings → Pages → Build and deployment → Source**
and choose **GitHub Actions**. The site will be at `https://tinymana.github.io/skidoodle/`.

Dev-only sprite/font preview: `npm run dev`, then open `/dev/sprites.html`.

## Controls (provisional — under evaluation)

| Key                 | Action                                   |
| ------------------- | ---------------------------------------- |
| WASD / Arrow keys   | Steer and push                           |
| Shift               | Snowplow brake                           |
| Space               | Jump (no paint while airborne)           |
| E                   | Paint on / off                           |
| Q                   | Cycle through the picture's colours (practice) |
| P / Esc             | Pause / quit to title                    |
| M                   | Mute                                     |
| H / L (menu)        | Yeti Hall of Shame / switch player       |
| \` (backtick)       | Developer tuning panel                   |

On phones and tablets (portrait or landscape): thumb joystick to steer and push; **PAINT**,
**JUMP** and **BRAKE** buttons; **II** to pause. Add `?touch=1` to the URL to try the phone
layout on a desktop.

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
