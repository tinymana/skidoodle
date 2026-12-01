/**
 * Phase 1 start screen (placeholder). The full interactive title screen with
 * animated skiers and the wandering yeti is Phase 2.
 */
import { PaintGrid } from '../paint/grid';
import { colorIndex } from '../paint/palette';
import { drawText, drawTextAligned } from '../render/font';
import { PaintLayer } from '../render/paintLayer';
import { buildPropSprites } from '../render/sprites/props';
import { buildSkierSprites } from '../render/sprites/skier';
import { drawSprite } from '../render/sprites/sprite';
import { drawPanel } from '../render/ui';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';
import { button } from '../ui/buttons';
import type { Layout } from '../ui/layout';

export interface TitleActions {
  start(): void;
}

const DECOR: Array<[keyof ReturnType<typeof buildPropSprites>, number, number]> = [
  ['tree', 24, 40], ['smalltree', 60, 24], ['tree', 456, 36], ['smalltree', 420, 60],
  ['tree', 26, 200], ['rock', 70, 300], ['tree', 452, 206], ['rock', 420, 330],
  ['smalltree', 30, 344], ['tree', 458, 346], ['rock', 110, 20], ['smalltree', 380, 18],
];

export class TitleScene {
  private frame = 0;
  private readonly props = buildPropSprites();
  private readonly skier = buildSkierSprites();
  private readonly streak: PaintLayer;

  constructor() {
    // Paint the logo underline streak with the real paint engine.
    const g = new PaintGrid(SCREEN_WIDTH, SCREEN_HEIGHT);
    this.streak = new PaintLayer(g);
    const pts: Array<[number, number]> = [
      [96, 104], [180, 98], [196, 90], [204, 99], [290, 92], [306, 84], [314, 93], [392, 84],
    ];
    for (let i = 1; i < pts.length; i++) {
      const color = colorIndex(i < 3 ? 'pink' : 'yellow');
      g.stampSegment(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 4, color);
    }
  }

  tick(): void {
    this.frame++;
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    for (const [k, x, y] of DECOR) drawSprite(ctx, this.props[k], x, y);

    this.streak.flush();
    ctx.drawImage(this.streak.canvas, 0, 0);
    // Placeholder logo: chunky bitmap lettering with an offset shadow.
    const logo = 'Ski Doodle';
    drawTextAligned(ctx, logo, 243, 39, 'center', '#000', 6);
    drawTextAligned(ctx, logo, 240, 36, 'center', '#3020b0', 6);
    drawSprite(ctx, this.skier.dirs[1], 440, 66 + Math.round(Math.sin(this.frame / 20) * 2));

    drawTextAligned(ctx, 'Paint the snow with your skis!', 240, 118, 'center', '#000', 1);

    drawPanel(ctx, 110, 138, 260, 150);
    const blink = this.frame % 60 < 42;
    if (blink) drawTextAligned(ctx, '▶ Press ENTER to choose a picture', 240, 150, 'center', '#000');
    drawTextAligned(ctx, 'Paint it, then race to the FINISH!', 240, 164, 'center', '#3858e8');
    const lines: Array<[string, string]> = [
      ['WASD / Arrows', 'steer + push'],
      ['Shift', 'snowplow brake'],
      ['Space', 'jump (no paint)'],
      ['E', 'paint on / off'],
      ['Q', 'cycle colour'],
      ['P / Esc', 'pause / quit'],
      ['M', 'mute'],
      ['` (backtick)', 'tuning panel'],
    ];
    lines.forEach(([k, v], i) => {
      drawText(ctx, k, 126, 182 + i * 12, '#000');
      drawText(ctx, v, 236, 182 + i * 12, '#404040');
    });

    drawTextAligned(ctx, 'PHASE 1 PROTOTYPE', 240, 304, 'center', '#808080');
    drawTextAligned(ctx, 'Tiny Mana Studios', 240, 336, 'center', '#000');
  }

  /** Phone layout: logo, tagline, one big button, and a few control tips. */
  renderTouch(ctx: CanvasRenderingContext2D, L: Layout, act: TitleActions): void {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, L.vw, L.vh);
    const sx = L.vw / SCREEN_WIDTH;
    const sy = L.vh / SCREEN_HEIGHT;
    for (const [k, x, y] of DECOR) drawSprite(ctx, this.props[k], Math.round(x * sx), Math.round(y * sy));
    const cx = Math.round(L.vw / 2);
    const top = L.mode === 'portrait' ? Math.round(L.vh * 0.14) : 20;
    // Logo block (same art as desktop), centred.
    this.streak.flush();
    ctx.drawImage(this.streak.canvas, cx - 240, top - 36);
    drawTextAligned(ctx, 'Ski Doodle', cx + 3, top + 3, 'center', '#000', 6);
    drawTextAligned(ctx, 'Ski Doodle', cx, top, 'center', '#3020b0', 6);
    drawTextAligned(ctx, 'Paint the snow with your skis!', cx, top + 82, 'center', '#000', 2);

    const bw = Math.min(360, L.vw - 40);
    const by = L.mode === 'portrait' ? Math.round(L.vh * 0.42) : top + 112;
    const pulse = this.frame % 60 < 42;
    button(ctx, { x: cx - bw / 2, y: by, w: bw, h: 64 }, pulse ? 'TAP TO PLAY' : '', act.start, { scale: 3, fill: '#c0c4f8' });

    const tips = [
      'Joystick: steer + push',
      'PAINT: paint on / off',
      'JUMP: hop without painting',
      'BRAKE: slow down, turn tight',
      'Paint it, then race to the FINISH!',
    ];
    const ty = by + (L.mode === 'portrait' ? 110 : 80);
    const gap = L.mode === 'portrait' ? 28 : 18;
    const scale = L.mode === 'portrait' ? 2 : 1;
    tips.forEach((t, i) => drawTextAligned(ctx, t, cx, ty + i * gap, 'center', i === 4 ? '#3858e8' : '#404040', scale));
    drawTextAligned(ctx, 'Tiny Mana Studios', cx, L.vh - 24, 'center', '#000', scale);
  }
}
