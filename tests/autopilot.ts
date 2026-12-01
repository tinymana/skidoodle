/**
 * Generic autopilot route planner: turns any picture template into a list of
 * strokes for the bot in ./bot.ts, visiting paint buckets as needed. Used to
 * prove every template is completable under the current physics and to
 * calibrate time limits. Not part of the game build.
 */
import type { Round } from '../src/game/round';
import { CELL } from '../src/paint/grid';
import { PAINT_COLORS } from '../src/paint/palette';
import { shapeContains } from '../src/templates/rasterize';
import type { PictureTemplate, Point, Shape } from '../src/templates/types';
import { circlePoints, runBot, type Stroke } from './bot';

const PAINT_SPEED = 55;
const TRAVEL_SPEED = 80;
const LEAD_IN = 8;

type Pt = [number, number];
const dist2 = (a: Pt, b: Pt) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

/** Candidate paint paths for a shape, all starting near `from`. */
function shapePath(s: Shape, from: Pt, brush: number): Pt[] {
  switch (s.type) {
    case 'ring': {
      const a0 = Math.atan2(from[1] - s.y, from[0] - s.x);
      return circlePoints(s.x, s.y, s.r, a0, a0 + Math.PI * 2 * 1.04);
    }
    case 'line': {
      let p = s.points.map((q) => [q[0], q[1]] as Pt);
      if (s.closed) {
        // Start at the vertex nearest `from`, go all the way round.
        let k = 0;
        p.forEach((q, i) => dist2(q, from) < dist2(p[k], from) && (k = i));
        p = [...p.slice(k), ...p.slice(0, k), p[k]];
      } else if (dist2(p[p.length - 1], from) < dist2(p[0], from)) p.reverse();
      return densify(p);
    }
    case 'ellipse':
      if (s.width !== undefined) {
        const pts: Pt[] = [];
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 2.08;
          pts.push([s.x + s.rx * Math.cos(a), s.y + s.ry * Math.sin(a)]);
        }
        return pts;
      }
      return fillPath(s, from, brush);
    default:
      return fillPath(s, from, brush);
  }
}

function densify(p: Pt[], step = 4): Pt[] {
  const out: Pt[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1];
    const [bx, by] = p[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}

/** Zig-zag rows across a filled shape. */
function fillPath(s: Shape, from: Pt, brush: number): Pt[] {
  let x0 = 480, x1 = 0, y0 = 336, y1 = 0;
  for (let y = 0; y < 336; y++)
    for (let x = 0; x < 480; x++)
      if (shapeContains(s, x + 0.5, y + 0.5)) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
  const h = y1 - y0;
  const w = x1 - x0;
  // Small blobs: one swipe through the middle along the long axis.
  if (Math.min(w, h) <= brush - 2) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const ends: [Pt, Pt] = w >= h ? [[x0 - 2, cy], [x1 + 2, cy]] : [[cx, y0 - 2], [cx, y1 + 2]];
    return densify(dist2(ends[1], from) < dist2(ends[0], from) ? [ends[1], ends[0]] : ends);
  }
  const rows: Pt[][] = [];
  const spacing = brush - 4;
  for (let y = y0 + spacing / 2; y <= y1; y += spacing) {
    let a = -1, b = -1;
    for (let x = x0; x <= x1; x++) if (shapeContains(s, x + 0.5, y)) { if (a < 0) a = x; b = x; }
    if (a >= 0) rows.push([[a + 2, y], [b - 2, y]]);
  }
  if (from[1] > (y0 + y1) / 2) rows.reverse();
  const pts: Pt[] = [];
  rows.forEach((r, i) => pts.push(...(i % 2 ? [r[1], r[0]] : r)));
  return densify(pts);
}

/** Slow down for sharp corners and tight curves. */
function cornerSpeeds(p: Pt[]): number[] {
  return p.map((_, i) => {
    if (i < 2 || i > p.length - 3) return PAINT_SPEED;
    const a = p[i - 2], b = p[i], c = p[i + 2];
    const a1 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const a2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
    let d = Math.abs(a2 - a1);
    if (d > Math.PI) d = 2 * Math.PI - d;
    return d > 1.2 ? 18 : d > 0.6 ? 30 : PAINT_SPEED;
  });
}

function leadIn(path: Pt[]): Pt {
  const [a, b] = [path[0], path[Math.min(path.length - 1, 2)]];
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [a[0] - ((b[0] - a[0]) / d) * LEAD_IN, a[1] - ((b[1] - a[1]) / d) * LEAD_IN];
}

export function planRoute(t: PictureTemplate): Stroke[] {
  const strokes: Stroke[] = [];
  let pos: Pt = [t.spawn.x, t.spawn.y];
  let current = t.colors[0];
  for (const color of t.colors) {
    if (color !== current) {
      const st = t.stations.find((s) => s.color === color)!;
      strokes.push({ points: [[st.x, st.y]], paint: false, speed: TRAVEL_SPEED });
      pos = [st.x, st.y];
      current = color;
    }
    const todo = t.shapes.filter((s) => s.color === color);
    while (todo.length) {
      // Nearest shape next.
      let best = 0;
      let bestPath: Pt[] = [];
      let bestD = Infinity;
      todo.forEach((s, i) => {
        const p = shapePath(s, pos, t.brushWidth);
        const d = dist2(p[0], pos);
        if (d < bestD) { bestD = d; best = i; bestPath = p; }
      });
      todo.splice(best, 1);
      strokes.push({ points: [leadIn(bestPath)], paint: false, speed: TRAVEL_SPEED });
      strokes.push({ points: bestPath as Point[], paint: true, speed: PAINT_SPEED, speeds: cornerSpeeds(bestPath) });
      pos = bestPath[bestPath.length - 1];
    }
  }
  return strokes;
}

/**
 * After the main route: go back and patch missed spots, like a player would.
 * Repeatedly picks the nearest unpainted target cell (switching buckets if
 * needed) and swipes through it.
 */
export function touchUp(round: Round, t: PictureTemplate, maxPasses = 40): void {
  const m = round.masks;
  for (let pass = 0; pass < maxPasses && round.phase === 'playing' && !round.gateOpen; pass++) {
    const s = round.skier;
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < m.target.length; i++) {
      const want = m.target[i];
      if (!want || round.grid.cells[i] === want) continue;
      const x = (i % m.cols) * CELL + 1, y = Math.floor(i / m.cols) * CELL + 1;
      // Prefer the current colour (no bucket trip).
      const d = (x - s.x) ** 2 + (y - s.y) ** 2 + (want === round.color ? 0 : 1e6);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) return;
    const want = m.target[best];
    const tx = (best % m.cols) * CELL + 1, ty = Math.floor(best / m.cols) * CELL + 1;
    const strokes: Stroke[] = [];
    if (want !== round.color) {
      const st = t.stations.find((x) => x.color === PAINT_COLORS[want - 1])!;
      strokes.push({ points: [[st.x, st.y]], paint: false, speed: TRAVEL_SPEED });
    }
    const from: Pt = strokes.length ? [strokes[0].points[0][0], strokes[0].points[0][1]] : [s.x, s.y];
    const d = Math.hypot(tx - from[0], ty - from[1]) || 1;
    const ux = (tx - from[0]) / d, uy = (ty - from[1]) / d;
    strokes.push({ points: [[tx - ux * 10, ty - uy * 10]], paint: false, speed: 40 });
    strokes.push({ points: [[tx - ux * 3, ty - uy * 3], [tx + ux * 4, ty + uy * 4]], paint: true, speed: 30 });
    runBot(round, strokes, 40, 6);
  }
}

/** Once the gate is open, ski up through the finish gate (paint off). */
export function goToFinish(round: Round): void {
  if (round.phase !== 'playing' || !round.gateOpen) return;
  const { x, y } = round.finish;
  runBot(
    round,
    [
      { points: [[x, y + 40]], paint: false, speed: TRAVEL_SPEED },
      { points: [[x, y + 20], [x, y - 2]], paint: false, speed: TRAVEL_SPEED },
    ],
    TRAVEL_SPEED,
    8,
  );
}

/** Full autopilot run: route, touch-ups until the gate opens, then the finish gate. */
export function autopilot(round: Round, t: PictureTemplate): void {
  runBot(round, planRoute(t), PAINT_SPEED, 8);
  touchUp(round, t);
  goToFinish(round);
}
