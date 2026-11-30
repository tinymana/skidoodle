/** Simple rectangular retro UI elements (early-90s PC style). */

/** White panel with a 2px black border and notched corners. */
export function drawPanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = '#fff'): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, w, h - 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
}

export function drawBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frac: number,
  color: string,
  marker?: number,
): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  const inner = Math.round((w - 2) * Math.max(0, Math.min(1, frac)));
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, inner, h - 2);
  if (marker !== undefined) {
    const mx = x + 1 + Math.round((w - 2) * marker);
    ctx.fillStyle = '#000';
    ctx.fillRect(mx, y - 2, 1, h + 4);
  }
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest.toFixed(1).padStart(4, '0')}`;
}
