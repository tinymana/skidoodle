# CLAUDE.md — working rules for Ski Doodle

You are the lead developer for Tiny Mana Studios. The user is the creative director and approves
major design decisions.

## Non-negotiables
- **Never silently change approved mechanics or art direction.** Propose in DECISIONS.md and ask.
- Early-90s Windows look: white snow, small black-outlined pixel sprites, bitmap text, bright
  flat colours. No gradients, vector illustration, 3D or modern mobile styling.
- Original assets only (inspired by SkiFree, never copied). Log assets in ASSET_MANIFEST.md.
- No paid services or recurring costs without approval.
- Don't build ahead of the approved phase (see ROADMAP.md).
- **Mobile-first, every project (studio rule from the CD):** most players are on phones. Every
  game must fit and be fully playable on a phone in 9:16 portrait and in landscape (touch controls,
  tappable menus), while keeping desktop keyboard/gamepad play great. Test phone viewports
  (e.g. 390×844 portrait, 844×390 landscape) for every UI change.

## Glossary
- **prod gen** = procedurally generated (the CD's term, used across all projects).

## Engineering rules
- The simulation must stay deterministic: fixed tick (`engine/loop.ts`), input via `InputFrame`
  bitmasks, `dsin/dcos` from `engine/dmath.ts` (never `Math.sin/cos/atan2`) and no
  `Math.random` inside `ski/`, `paint/`, `templates/` or `game/round.ts`. Render-only code may use them.
- Scoring reads only logical masks/grids, never pixels.
- Keep `src/ski/` independent of painting and rendering (reused by a future game).
- New pictures = new JSON in `src/templates/data/`; no engine edits.
- Test every feature: `npm test`, `npm run build`. Use `tests/completable.test.ts`-style bot
  checks when tuning templates or physics.
- Update CHANGELOG.md, ROADMAP.md and relevant docs with each change.
- The website (`index.html`, `notes/`, `src/site/`) shares the game's retro look. Notable
  milestones get a `devlog/YYYY-MM-DD-title.md` entry.

## Commands
`npm run dev` · `npm test` · `npm run build` · `npm run typecheck`
