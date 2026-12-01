/** Practice picture-select screen: pick any picture from the library. */
import { colorIndex, swatch } from '../paint/palette';
import { drawText, drawTextAligned } from '../render/font';
import { renderTargetThumb } from '../render/paintLayer';
import { drawPanel, formatTime } from '../render/ui';
import { rasterizeTemplate } from '../templates/rasterize';
import { TEMPLATES } from '../templates/registry';
import type { PictureTemplate } from '../templates/types';
import { ARENA_HEIGHT, ARENA_WIDTH, SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';
import { loadBest } from './settings';
import { button } from '../ui/buttons';
import type { Layout, Rect } from '../ui/layout';

export interface MenuActions {
  start(t: PictureTemplate): void;
  shame(): void;
  switchPlayer(): void;
  back(): void;
}
import { leaderboard } from '../net';
import type { Board, Profile } from '../net/leaderboard';

export const TIER_NAMES = ['', 'Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'];

/** Remembered across visits so "back to menu" keeps your place. */
let selected = 0;

const thumbs = new Map<string, HTMLCanvasElement>();
function thumbFor(t: PictureTemplate): HTMLCanvasElement {
  let c = thumbs.get(t.id);
  if (!c) {
    c = renderTargetThumb(rasterizeTemplate(t, ARENA_WIDTH, ARENA_HEIGHT), 0.4);
    thumbs.set(t.id, c);
  }
  return c;
}

export class MenuScene {
  private frame = 0;
  readonly templates = TEMPLATES;
  private readonly boards = new Map<string, Board>();
  private readonly boardError = new Set<string>();
  private readonly loading = new Set<string>();

  constructor(readonly profile: Profile | null) {}

  private fetchBoard(id: string): void {
    if (this.boards.has(id) || this.loading.has(id)) return;
    this.loading.add(id);
    leaderboard()
      .board(id)
      .then((b) => this.boards.set(id, b))
      .catch(() => this.boardError.add(id))
      .finally(() => this.loading.delete(id));
  }

  get current(): PictureTemplate {
    return this.templates[selected];
  }

  move(delta: number): void {
    selected = (selected + delta + this.templates.length) % this.templates.length;
  }

  tick(): void {
    this.frame++;
    this.fetchBoard(this.current.id);
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    drawTextAligned(ctx, 'Choose a picture', 240, 10, 'center', '#3020b0', 2);

    // --- List, grouped by tier ---------------------------------------------
    drawPanel(ctx, 12, 34, 190, 300);
    let y = 44;
    let lastTier = 0;
    this.templates.forEach((t, i) => {
      if (t.tier !== lastTier) {
        if (lastTier) y += 4;
        drawText(ctx, `Tier ${t.tier} · ${TIER_NAMES[t.tier]}`, 22, y, '#808080');
        y += 13;
        lastTier = t.tier;
      }
      if (i === selected) {
        ctx.fillStyle = '#c0c4f8';
        ctx.fillRect(16, y - 2, 182, 11);
        drawText(ctx, '▶', 22, y);
      }
      drawText(ctx, t.name, 34, y);
      const best = loadBest(t.id);
      if (best?.time !== undefined) drawTextAligned(ctx, formatTime(best.time), 194, y, 'right', '#20a838');
      y += 12;
    });

    // --- Preview + leaderboards -------------------------------------------
    const t = this.current;
    drawPanel(ctx, 212, 34, 256, 300);
    const th = thumbFor(t);
    const tw = Math.round(th.width * 0.75);
    const thh = Math.round(th.height * 0.75);
    const tx = 340 - tw / 2;
    ctx.fillStyle = '#000';
    ctx.fillRect(tx - 2, 42, tw + 4, thh + 4);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(th, tx, 44, tw, thh);
    drawTextAligned(ctx, t.name, 340, 154, 'center', '#000', 2);
    const best = loadBest(t.id);
    drawTextAligned(
      ctx,
      `Tier ${t.tier} · ${formatTime(t.timeLimit)} · best ${best?.time !== undefined ? formatTime(best.time) : '--'}`,
      340, 172, 'center', '#606060',
    );

    // Top 3 boards.
    const board = this.boards.get(t.id);
    for (const [col, title, key] of [[220, 'FASTEST', 'fastest'], [344, 'MOST ACCURATE', 'accurate']] as const) {
      drawText(ctx, title, col + 4, 188, '#3020b0');
      for (let i = 0; i < 3; i++) {
        const e = board?.[key][i];
        const y = 200 + i * 11;
        drawText(ctx, `${i + 1}`, col + 4, y, '#808080');
        if (!board) { if (i === 0) drawText(ctx, this.boardError.has(t.id) ? 'offline' : '...', col + 14, y, '#a0a0a0'); continue; }
        if (!e) { drawText(ctx, '---', col + 14, y, '#c0c0c0'); continue; }
        const mine = this.profile?.initials === e.initials;
        drawText(ctx, e.initials, col + 14, y, mine ? '#e8202a' : '#000');
        const v = key === 'fastest' ? formatTime(e.timeMs / 1000) : `${(e.accuracy * 100).toFixed(1)}%`;
        drawTextAligned(ctx, v, col + 116, y, 'right');
      }
    }

    // Colours.
    drawText(ctx, 'Colours', 228, 240);
    t.colors.forEach((c, i) => {
      const x = 452 - (t.colors.length - i) * 14;
      ctx.fillStyle = '#000';
      ctx.fillRect(x, 238, 12, 12);
      ctx.fillStyle = swatch(colorIndex(c)).base;
      ctx.fillRect(x + 2, 240, 8, 8);
    });
    if (t.colors.length > 1) drawTextAligned(ctx, 'Ski through buckets to switch colour', 340, 256, 'center', '#3858e8');

    const blink = this.frame % 60 < 42;
    if (blink) drawTextAligned(ctx, '▶ ENTER to ski', 340, 274, 'center', '#000');
    drawTextAligned(ctx, 'Up/Down choose · Esc back', 340, 288, 'center', '#808080');
    drawTextAligned(ctx, 'H: Yeti Hall of Shame', 340, 302, 'center', '#e8202a');
    const who = this.profile ? `Player ${this.profile.initials} · L: switch` : 'Guest (not ranked) · L: sign in';
    drawTextAligned(ctx, who, 340, 316, 'center', this.profile ? '#20a838' : '#808080');
  }

  /** Select a picture by index (taps). */
  select(i: number): void {
    selected = i;
  }

  /** Phone layout: big picture buttons, preview, top-3 boards and a SKI button. */
  renderTouch(ctx: CanvasRenderingContext2D, L: Layout, act: MenuActions): void {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, L.vw, L.vh);
    const portrait = L.mode === 'portrait';
    const t = this.current;

    // --- Picture buttons: 2 columns, grouped by tier --------------------------
    const listX = 8;
    const listW = portrait ? L.vw - 16 : Math.min(Math.floor(L.vw * 0.56), 420) - 12;
    const colW = Math.floor((listW - 6) / 2);
    const rowH = portrait ? 40 : 32;
    let y = portrait ? 48 : 30;
    drawTextAligned(ctx, 'Choose a picture', portrait ? L.vw / 2 : listX + listW / 2, portrait ? 12 : 8, 'center', '#3020b0', portrait ? 3 : 2);
    let tier = 0;
    let col = 0;
    this.templates.forEach((tp, i) => {
      if (tp.tier !== tier) {
        if (col === 1) { y += rowH + 6; col = 0; }
        tier = tp.tier;
        drawText(ctx, `TIER ${tp.tier} · ${TIER_NAMES[tp.tier].toUpperCase()}`, listX + 2, y + 2, '#808080');
        y += 14;
      }
      const r: Rect = { x: listX + col * (colW + 6), y, w: colW, h: rowH };
      const best = loadBest(tp.id);
      button(ctx, r, tp.name + (best?.time !== undefined ? ' *' : ''), () => {
        if (i === selected) act.start(tp);
        else this.select(i);
      }, { selected: i === selected, scale: 2 });
      col++;
      if (col === 2) { col = 0; y += rowH + 6; }
    });
    if (col === 1) y += rowH + 6;

    // --- Preview + boards ------------------------------------------------------
    const px = portrait ? 8 : listX + listW + 12;
    const pw = portrait ? L.vw - 16 : L.vw - px - 8;
    let py = portrait ? y + 4 : 8;
    const th = thumbFor(t);
    const k = portrait ? 1.25 : Math.min(1, (pw - 8) / th.width, 0.85);
    const tw = Math.round(th.width * k);
    const thh = Math.round(th.height * k);
    const thumbX = portrait ? px : px + Math.round((pw - tw) / 2);
    ctx.fillStyle = '#000';
    ctx.fillRect(thumbX - 2, py - 2, tw + 4, thh + 4);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(th, thumbX, py, tw, thh);
    const best = loadBest(t.id);
    const info = [`Tier ${t.tier} · ${TIER_NAMES[t.tier]}`, `Time ${formatTime(t.timeLimit)}`, `Best ${best?.time !== undefined ? formatTime(best.time) : '--'}`];
    if (portrait) {
      const ix = px + tw + 12;
      drawText(ctx, t.name, ix, py + 4, '#000', 2);
      info.forEach((line, i) => drawText(ctx, line, ix, py + 30 + i * 18, '#404040', 2));
      t.colors.forEach((c, i) => {
        ctx.fillStyle = '#000';
        ctx.fillRect(ix + i * 22, py + 92, 18, 18);
        ctx.fillStyle = swatch(colorIndex(c)).base;
        ctx.fillRect(ix + i * 22 + 2, py + 94, 14, 14);
      });
      py += thh + 14;
    } else {
      py += thh + 6;
      drawTextAligned(ctx, t.name, px + pw / 2, py, 'center', '#000', 2);
      drawTextAligned(ctx, info.join(' · '), px + pw / 2, py + 18, 'center', '#606060');
      py += 32;
    }

    const board = this.boards.get(t.id);
    const bs = portrait ? 2 : 1;
    const lh = portrait ? 22 : 11;
    const colBW = Math.floor(pw / 2);
    for (const [ci, title, key] of [[0, 'FASTEST', 'fastest'], [1, 'MOST ACCURATE', 'accurate']] as const) {
      const bx = px + ci * colBW;
      drawText(ctx, title, bx, py, '#3020b0', bs);
      for (let i = 0; i < 3; i++) {
        const e = board?.[key][i];
        const ry = py + lh + 4 + i * lh;
        drawText(ctx, `${i + 1}`, bx, ry, '#808080', bs);
        if (!board) { if (i === 0) drawText(ctx, this.boardError.has(t.id) ? 'offline' : '...', bx + 10 * bs, ry, '#a0a0a0', bs); continue; }
        if (!e) { drawText(ctx, '---', bx + 10 * bs, ry, '#c0c0c0', bs); continue; }
        const mine = this.profile?.initials === e.initials;
        drawText(ctx, e.initials, bx + 10 * bs, ry, mine ? '#e8202a' : '#000', bs);
        const v = key === 'fastest' ? formatTime(e.timeMs / 1000) : `${(e.accuracy * 100).toFixed(1)}%`;
        drawTextAligned(ctx, v, bx + colBW - 8, ry, 'right', '#000', bs);
      }
    }
    py += lh * 4 + 10;

    // --- Actions -----------------------------------------------------------------
    const skiH = portrait ? 60 : 44;
    const barH = portrait ? 48 : 34;
    const barY = L.vh - barH - 8;
    const skiY = portrait ? Math.min(py, barY - skiH - 10) : barY - skiH - 8;
    button(ctx, { x: px, y: skiY, w: pw, h: skiH }, `SKI! ${t.name}`, () => act.start(t), { scale: portrait ? 3 : 2, fill: '#c0c4f8' });
    const bw = Math.floor((pw - 12) / 3);
    button(ctx, { x: px, y: barY, w: bw, h: barH }, 'YETI SHAME', act.shame, { color: '#e8202a' });
    button(ctx, { x: px + bw + 6, y: barY, w: bw, h: barH }, this.profile ? `PLAYER ${this.profile.initials}` : 'SIGN IN', act.switchPlayer, { color: this.profile ? '#20a838' : '#000' });
    button(ctx, { x: px + 2 * (bw + 6), y: barY, w: bw, h: barH }, 'BACK', act.back);
  }
}
