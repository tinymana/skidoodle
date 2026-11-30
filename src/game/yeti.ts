/**
 * Yeti crossings: at seeded-random moments a yeti stomps across the arena,
 * straight through the picture. Touching it knocks you over. Fully
 * deterministic — every player with the same round seed sees the same yeti
 * at the same tick on the same path.
 */
import { TICK_RATE } from '../engine/loop';
import { mulberry32 } from '../engine/rng';

export interface YetiSettings {
  /** Crossings per 90 seconds of round time (scaled to the round length). */
  crossings: number;
  /** Walking speed (px/s). */
  speed: number;
  /** Warning time before the yeti appears (s). */
  warning: number;
}

export const DEFAULT_YETI: Readonly<YetiSettings> = Object.freeze({ crossings: 2, speed: 55, warning: 1.5 });

export const YETI_RADIUS = 9;
/** Distance outside the arena where yetis start and finish. */
const OFFSCREEN = 20;

export type YetiPhase = 'waiting' | 'warning' | 'walking' | 'gone';

export interface Yeti {
  /** Play tick at which the yeti steps into view. */
  enterTick: number;
  warnTick: number;
  x0: number;
  y0: number;
  /** Unit direction of travel. */
  dx: number;
  dy: number;
  length: number;
  x: number;
  y: number;
  phase: YetiPhase;
  /** Where the warning marker is shown (clamped inside the arena). */
  warnX: number;
  warnY: number;
}

/**
 * Plans the round's crossings. Crossings are spread over the round: each one
 * falls at a random moment inside its own slice of the time limit.
 */
export function planYetis(
  seed: number,
  s: YetiSettings,
  timeLimit: number,
  arenaW: number,
  arenaH: number,
  focusX: number,
  focusY: number,
): Yeti[] {
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  const n = Math.max(0, Math.round((s.crossings * timeLimit) / 90));
  const yetis: Yeti[] = [];
  const crossTime = (arenaW + 2 * OFFSCREEN) / Math.max(1, s.speed);
  for (let i = 0; i < n; i++) {
    // Leave the first 10 s and enough time to finish crossing.
    const lo = 10 + ((timeLimit - 10) * i) / n;
    const hi = Math.max(lo, 10 + ((timeLimit - 10) * (i + 1)) / n - crossTime * 0.5);
    const enterTick = Math.round((lo + rnd() * (hi - lo)) * TICK_RATE);

    // Pick a side to enter from and aim through the picture.
    const side = Math.floor(rnd() * 4); // 0 left, 1 right, 2 top, 3 bottom
    const tx = focusX + (rnd() - 0.5) * 120;
    const ty = focusY + (rnd() - 0.5) * 90;
    let x0: number;
    let y0: number;
    if (side === 0) { x0 = -OFFSCREEN; y0 = 30 + rnd() * (arenaH - 60); }
    else if (side === 1) { x0 = arenaW + OFFSCREEN; y0 = 30 + rnd() * (arenaH - 60); }
    else if (side === 2) { x0 = 30 + rnd() * (arenaW - 60); y0 = -OFFSCREEN; }
    else { x0 = 30 + rnd() * (arenaW - 60); y0 = arenaH + OFFSCREEN; }
    let dx = tx - x0;
    let dy = ty - y0;
    const d = Math.sqrt(dx * dx + dy * dy);
    dx /= d;
    dy /= d;
    const length = exitDistance(x0, y0, dx, dy, arenaW, arenaH);
    const warnTick = enterTick - Math.round(s.warning * TICK_RATE);
    yetis.push({
      enterTick, warnTick, x0, y0, dx, dy, length, x: x0, y: y0, phase: 'waiting',
      warnX: Math.min(arenaW - 10, Math.max(10, x0)),
      warnY: Math.min(arenaH - 10, Math.max(10, y0)),
    });
  }
  return yetis;
}

/** How far along (dx, dy) until the point is fully outside the arena again. */
function exitDistance(x0: number, y0: number, dx: number, dy: number, w: number, h: number): number {
  let t = Infinity;
  if (dx > 0) t = Math.min(t, (w + OFFSCREEN - x0) / dx);
  if (dx < 0) t = Math.min(t, (-OFFSCREEN - x0) / dx);
  if (dy > 0) t = Math.min(t, (h + OFFSCREEN - y0) / dy);
  if (dy < 0) t = Math.min(t, (-OFFSCREEN - y0) / dy);
  return t;
}

export type YetiEvent = 'yetiWarn' | 'yetiEnter';

/** Advance all yetis to `playTick`; returns events raised this tick. */
export function stepYetis(yetis: Yeti[], playTick: number, speed: number): YetiEvent[] {
  const events: YetiEvent[] = [];
  for (const y of yetis) {
    if (y.phase === 'waiting' && playTick >= y.warnTick) {
      y.phase = 'warning';
      events.push('yetiWarn');
    }
    if (y.phase === 'warning' && playTick >= y.enterTick) {
      y.phase = 'walking';
      events.push('yetiEnter');
    }
    if (y.phase === 'walking') {
      const dist = ((playTick - y.enterTick) * speed) / TICK_RATE;
      if (dist >= y.length) {
        y.phase = 'gone';
        continue;
      }
      y.x = y.x0 + y.dx * dist;
      y.y = y.y0 + y.dy * dist;
    }
  }
  return events;
}
