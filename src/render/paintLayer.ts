/**
 * Visual paint layer. Mirrors the logical PaintGrid into pixels with a crayon
 * texture. Purely cosmetic: scoring never reads from here.
 */
import { hash2 } from '../engine/rng';
import { CELL, type PaintGrid } from '../paint/grid';
import { SWATCHES } from '../paint/palette';
import type { TargetMasks } from '../templates/rasterize';

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const BASE = SWATCHES.map((s) => rgb(s.base));
const SHADE = SWATCHES.map((s) => rgb(s.shade));
const GUIDE = SWATCHES.map((s) => rgb(s.guide));

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export class PaintLayer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private dirty = true;

  constructor(private readonly grid: PaintGrid) {
    const w = grid.cols * CELL;
    const h = grid.rows * CELL;
    this.canvas = makeCanvas(w, h);
    this.ctx = this.canvas.getContext('2d')!;
    this.image = this.ctx.createImageData(w, h);
    grid.onChange((cell, _old, color) => this.paintCell(cell, color));
    for (let i = 0; i < grid.cells.length; i++) if (grid.cells[i]) this.paintCell(i, grid.cells[i]);
  }

  private paintCell(cell: number, color: number): void {
    const c = cell % this.grid.cols;
    const r = (cell / this.grid.cols) | 0;
    const w = this.image.width;
    const d = this.image.data;
    for (let py = 0; py < CELL; py++) {
      for (let px = 0; px < CELL; px++) {
        const x = c * CELL + px;
        const y = r * CELL + py;
        const o = (y * w + x) * 4;
        if (color === 0) {
          d[o + 3] = 0;
          continue;
        }
        // ~1 in 6 pixels gets the darker crayon shade.
        const [R, G, B] = hash2(x, y) % 6 === 0 ? SHADE[color - 1] : BASE[color - 1];
        d[o] = R;
        d[o + 1] = G;
        d[o + 2] = B;
        d[o + 3] = 255;
      }
    }
    this.dirty = true;
  }

  /** Push pending changes to the canvas. */
  flush(): void {
    if (!this.dirty) return;
    this.ctx.putImageData(this.image, 0, 0);
    this.dirty = false;
  }
}

/** Faint dithered guide showing the target picture. */
export function renderGuide(masks: TargetMasks): HTMLCanvasElement {
  const w = masks.cols * CELL;
  const h = masks.rows * CELL;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = masks.target[((y / CELL) | 0) * masks.cols + ((x / CELL) | 0)];
      if (!t || (x + y) % 2) continue;
      const [R, G, B] = GUIDE[t - 1];
      const o = (y * w + x) * 4;
      img.data[o] = R;
      img.data[o + 1] = G;
      img.data[o + 2] = B;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Small solid preview of the target picture (for result screens). */
export function renderTargetThumb(masks: TargetMasks, scale: number): HTMLCanvasElement {
  const w = Math.ceil(masks.cols * CELL * scale);
  const h = Math.ceil(masks.rows * CELL * scale);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  const step = Math.max(1, Math.round(1 / (CELL * scale)));
  for (let r = 0; r < masks.rows; r += step) {
    for (let c = 0; c < masks.cols; c += step) {
      const t = masks.target[r * masks.cols + c];
      if (!t) continue;
      ctx.fillStyle = SWATCHES[t - 1].base;
      ctx.fillRect(Math.floor(c * CELL * scale), Math.floor(r * CELL * scale), 1, 1);
    }
  }
  return canvas;
}
