/**
 * Pixel sprites authored as text. Each character maps to a palette colour;
 * '.' is transparent. Sprites are baked once into canvases and drawn with
 * nearest-neighbour scaling only.
 */
export type SpritePalette = Record<string, string>;

export interface SpriteDef {
  rows: string[];
  /** Anchor point (feet / base) in sprite pixels. */
  ax: number;
  ay: number;
}

export interface BakedSprite {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  w: number;
  h: number;
  ax: number;
  ay: number;
}

export function mirrorDef(def: SpriteDef): SpriteDef {
  const w = Math.max(...def.rows.map((r) => r.length));
  return {
    rows: def.rows.map((r) => r.padEnd(w, '.').split('').reverse().join('')),
    ax: w - 1 - def.ax,
    ay: def.ay,
  };
}

function makeCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function bake(def: SpriteDef, palette: SpritePalette): BakedSprite {
  const h = def.rows.length;
  const w = Math.max(...def.rows.map((r) => r.length));
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  for (let y = 0; y < h; y++) {
    const row = def.rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) throw new Error(`Sprite palette missing '${ch}'`);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return { canvas, w, h, ax: def.ax, ay: def.ay };
}

export function drawSprite(ctx: CanvasRenderingContext2D, s: BakedSprite, x: number, y: number): void {
  ctx.drawImage(s.canvas as CanvasImageSource, Math.round(x) - s.ax, Math.round(y) - s.ay);
}
