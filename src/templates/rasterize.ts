/**
 * Deterministic rasteriser: converts a template's vector shapes into logical
 * scoring masks on the paint-cell grid. Uses only arithmetic and comparisons.
 */
import { CELL } from '../paint/grid';
import { colorIndex } from '../paint/palette';
import type { PictureTemplate, Point, Shape } from './types';

export interface TargetMasks {
  cols: number;
  rows: number;
  /** Required colour index per cell (0 = should stay unpainted). */
  target: Uint8Array;
  /** 1 where paint is tolerated without penalty (near the picture). */
  tolerance: Uint8Array;
  /** Number of cells with a required colour. */
  requiredCount: number;
}

function distToSegmentSq(px: number, py: number, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - a[0]) * dx + (py - a[1]) * dy) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = a[0] + dx * t - px;
  const ey = a[1] + dy * t - py;
  return ex * ex + ey * ey;
}

function pointInPolygon(px: number, py: number, pts: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Does world point (px, py) lie inside the shape? */
export function shapeContains(s: Shape, px: number, py: number): boolean {
  switch (s.type) {
    case 'ring': {
      const dx = px - s.x;
      const dy = py - s.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      return Math.abs(d - s.r) <= s.width / 2;
    }
    case 'disc': {
      const dx = px - s.x;
      const dy = py - s.y;
      return dx * dx + dy * dy <= s.r * s.r;
    }
    case 'ellipse': {
      const nx = (px - s.x) / s.rx;
      const ny = (py - s.y) / s.ry;
      const v = nx * nx + ny * ny;
      if (s.width === undefined) return v <= 1;
      // Approximate outline: compare against inner/outer ellipses.
      const h = s.width / 2;
      const ox = (px - s.x) / (s.rx + h);
      const oy = (py - s.y) / (s.ry + h);
      const ix = (px - s.x) / Math.max(0.001, s.rx - h);
      const iy = (py - s.y) / Math.max(0.001, s.ry - h);
      return ox * ox + oy * oy <= 1 && ix * ix + iy * iy >= 1;
    }
    case 'line': {
      const r2 = (s.width / 2) * (s.width / 2);
      const pts = s.points;
      const n = s.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) {
        if (distToSegmentSq(px, py, pts[i], pts[(i + 1) % pts.length]) <= r2) return true;
      }
      return false;
    }
    case 'polygon':
      return pointInPolygon(px, py, s.points);
    case 'rect': {
      const inOuter = px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h;
      if (s.width === undefined || !inOuter) return inOuter;
      const w = s.width;
      return !(px > s.x + w && px < s.x + s.w - w && py > s.y + w && py < s.y + s.h - w);
    }
  }
}

export function rasterizeTemplate(t: PictureTemplate, worldW: number, worldH: number): TargetMasks {
  const cols = Math.ceil(worldW / CELL);
  const rows = Math.ceil(worldH / CELL);
  const target = new Uint8Array(cols * rows);
  const tolerance = new Uint8Array(cols * rows);

  // Later shapes paint over earlier ones (details on top of fills).
  for (const s of t.shapes) {
    const ci = colorIndex(s.color);
    for (let r = 0; r < rows; r++) {
      const py = (r + 0.5) * CELL;
      for (let c = 0; c < cols; c++) {
        if (shapeContains(s, (c + 0.5) * CELL, py)) target[r * cols + c] = ci;
      }
    }
  }

  // Tolerance band: dilate the required area by `tolerance` world px.
  const tr = t.tolerance / CELL;
  const k = Math.ceil(tr);
  const kernel: number[] = [];
  for (let dy = -k; dy <= k; dy++)
    for (let dx = -k; dx <= k; dx++) if (dx * dx + dy * dy <= tr * tr) kernel.push(dx, dy);

  let requiredCount = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!target[r * cols + c]) continue;
      requiredCount++;
      for (let i = 0; i < kernel.length; i += 2) {
        const cc = c + kernel[i];
        const rr = r + kernel[i + 1];
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        const j = rr * cols + cc;
        if (!target[j]) tolerance[j] = 1;
      }
    }
  }
  return { cols, rows, target, tolerance, requiredCount };
}
