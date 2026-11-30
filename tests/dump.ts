import { writeFileSync } from 'node:fs';
import type { Round } from '../src/game/round';
/** Debug helper: write the round's paint vs target as a PPM image. */
export function dumpRound(r: Round, path: string): void {
  const { cols, rows, target, tolerance } = r.masks;
  const px = Buffer.alloc(cols * rows * 3);
  for (let i = 0; i < cols * rows; i++) {
    const p = r.grid.cells[i];
    let c = [255, 255, 255];
    if (target[i]) c = [190, 200, 250];
    else if (tolerance[i]) c = [240, 240, 240];
    if (p) c = target[i] === p ? [40, 60, 230] : tolerance[i] ? [120, 120, 120] : [230, 30, 30];
    px.set(c, i * 3);
  }
  writeFileSync(path, Buffer.concat([Buffer.from(`P6 ${cols} ${rows} 255\n`), px]));
}
