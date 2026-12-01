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

  get current(): PictureTemplate {
    return this.templates[selected];
  }

  move(delta: number): void {
    selected = (selected + delta + this.templates.length) % this.templates.length;
  }

  tick(): void {
    this.frame++;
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

    // --- Preview -------------------------------------------------------------
    const t = this.current;
    drawPanel(ctx, 212, 34, 256, 300);
    const th = thumbFor(t);
    const tx = 240 + 100 - th.width / 2;
    ctx.fillStyle = '#000';
    ctx.fillRect(tx - 2, 46, th.width + 4, th.height + 4);
    ctx.drawImage(th, tx, 48);
    drawTextAligned(ctx, t.name, 340, 194, 'center', '#000', 2);
    drawTextAligned(ctx, `Tier ${t.tier} · ${TIER_NAMES[t.tier]}`, 340, 214, 'center', '#606060');

    const rows: Array<[string, string]> = [
      ['Time limit', formatTime(t.timeLimit)],
      ['Best time', (() => { const b = loadBest(t.id); return b?.time !== undefined ? formatTime(b.time) : '--'; })()],
    ];
    rows.forEach(([k, v], i) => {
      drawText(ctx, k, 228, 232 + i * 12);
      drawTextAligned(ctx, v, 452, 232 + i * 12, 'right');
    });
    drawText(ctx, 'Colours', 228, 260);
    t.colors.forEach((c, i) => {
      const x = 452 - (t.colors.length - i) * 14;
      ctx.fillStyle = '#000';
      ctx.fillRect(x, 258, 12, 12);
      ctx.fillStyle = swatch(colorIndex(c)).base;
      ctx.fillRect(x + 2, 260, 8, 8);
    });
    if (t.colors.length > 1) drawTextAligned(ctx, 'Ski through buckets to switch colour', 340, 282, 'center', '#3858e8');

    const blink = this.frame % 60 < 42;
    if (blink) drawTextAligned(ctx, '▶ ENTER to ski', 340, 304, 'center', '#000');
    drawTextAligned(ctx, 'Up/Down choose · Esc back', 340, 318, 'center', '#808080');
  }
}
