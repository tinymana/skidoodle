/**
 * A simple autopilot that skis a template using only the normal 8-way inputs.
 * Used to prove a template is completable under the current physics and to
 * estimate a par time. Not part of the game build.
 */
import { Btn, type InputFrame } from '../src/engine/input';
import { Round } from '../src/game/round';
import { speedOf } from '../src/ski/physics';

export interface Stroke {
  points: Array<[number, number]>;
  paint: boolean;
  /** Target cruise speed (px/s) for this stroke. */
  speed?: number;
}

const DIR8: Array<[number, InputFrame]> = [
  [0, Btn.Right],
  [Math.PI / 4, Btn.Down | Btn.Right],
  [Math.PI / 2, Btn.Down],
  [(3 * Math.PI) / 4, Btn.Down | Btn.Left],
  [Math.PI, Btn.Left],
  [(-3 * Math.PI) / 4, Btn.Up | Btn.Left],
  [-Math.PI / 2, Btn.Up],
  [-Math.PI / 4, Btn.Up | Btn.Right],
];

function dirInput(angle: number): InputFrame {
  let best = DIR8[0][1];
  let bd = Infinity;
  for (const [a, f] of DIR8) {
    let d = Math.abs(angle - a) % (2 * Math.PI);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best;
}

export function circlePoints(cx: number, cy: number, r: number, a0: number, a1: number, step = 3): Array<[number, number]> {
  const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * r) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number];
  });
}

export function runBot(round: Round, strokes: Stroke[], cruise = 120, lookahead = 14): void {
  while (round.phase === 'countdown') round.step(0);
  let si = 0;
  let pi = 0;
  let wantPaint = strokes[0].paint;
  let pendingToggle = round.paintOn !== wantPaint;
  while (round.phase === 'playing' && si < strokes.length) {
    const s = round.skier;
    const pts = strokes[si].points;
    // Advance along the path to the nearest point ahead.
    while (pi < pts.length - 1) {
      const [x, y] = pts[pi];
      const [nx, ny] = pts[pi + 1];
      if ((nx - s.x) ** 2 + (ny - s.y) ** 2 <= (x - s.x) ** 2 + (y - s.y) ** 2) pi++;
      else break;
    }
    // Lookahead target.
    let ti = pi;
    let acc = 0;
    while (ti < pts.length - 1 && acc < lookahead) {
      acc += Math.hypot(pts[ti + 1][0] - pts[ti][0], pts[ti + 1][1] - pts[ti][1]);
      ti++;
    }
    const [tx, ty] = pts[ti];
    let f = dirInput(Math.atan2(ty - s.y, tx - s.x));
    if (speedOf(s) > (strokes[si].speed ?? cruise)) f |= Btn.Brake;
    if (pendingToggle) {
      f |= Btn.TogglePaint;
      pendingToggle = false;
    }
    round.step(f);
    const [ex, ey] = pts[pts.length - 1];
    if (pi >= pts.length - 2 && (ex - s.x) ** 2 + (ey - s.y) ** 2 < 36) {
      si++;
      pi = 0;
      if (si < strokes.length && strokes[si].paint !== wantPaint) {
        wantPaint = strokes[si].paint;
        pendingToggle = true;
      }
    }
  }
}
