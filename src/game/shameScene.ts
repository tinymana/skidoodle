/** The Yeti Hall of Shame: players the yeti has flattened most often. */
import { leaderboard } from '../net';
import type { ShameEntry } from '../net/leaderboard';
import { drawText, drawTextAligned } from '../render/font';
import { buildYetiSprites } from '../render/sprites/yeti';
import { drawSprite } from '../render/sprites/sprite';
import { drawPanel } from '../render/ui';
import { SCREEN_HEIGHT, SCREEN_WIDTH } from './constants';

export class ShameScene {
  private frame = 0;
  private entries: ShameEntry[] | null = null;
  private error = false;
  private readonly yeti = buildYetiSprites();

  constructor() {
    leaderboard()
      .yetiShame()
      .then((e) => (this.entries = e))
      .catch(() => (this.error = true));
  }

  tick(): void {
    this.frame++;
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    drawTextAligned(ctx, 'YETI HALL OF SHAME', 240, 18, 'center', '#e8202a', 3);
    drawTextAligned(ctx, 'Most times flattened by the yeti', 240, 46, 'center', '#606060');
    const roar = Math.floor(this.frame / 50) % 3 === 0;
    drawSprite(ctx, roar ? this.yeti.roarRight : this.yeti.right[Math.floor(this.frame / 10) % 2], 60, 110);
    drawSprite(ctx, roar ? this.yeti.roarLeft : this.yeti.left[Math.floor(this.frame / 10) % 2], 420, 110);

    drawPanel(ctx, 110, 64, 260, 252);
    if (this.error) drawTextAligned(ctx, 'Leaderboard unreachable', 240, 170, 'center', '#e8202a');
    else if (!this.entries) drawTextAligned(ctx, 'Loading...', 240, 170, 'center', '#808080');
    else if (!this.entries.length) drawTextAligned(ctx, 'Nobody yet. The yeti is hungry.', 240, 170, 'center', '#808080');
    else {
      this.entries.forEach((e, i) => {
        const y = 80 + i * 22;
        const top = i === 0;
        drawText(ctx, `${i + 1}.`, 130, y, '#808080', 2);
        drawText(ctx, e.initials, 170, y, top ? '#e8202a' : '#000', 2);
        drawTextAligned(ctx, `${e.yetiHits}`, 330, y, 'right', '#000', 2);
        drawText(ctx, e.yetiHits === 1 ? 'hit' : 'hits', 334, y + 6, '#808080');
      });
    }
    drawTextAligned(ctx, leaderboard().online ? 'All players, worldwide' : 'This device only', 240, 322, 'center', '#a0a0a0');
    drawTextAligned(ctx, 'Esc / Enter: back', 240, 340, 'center', '#808080');
  }
}
