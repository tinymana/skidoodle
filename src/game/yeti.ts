/**
 * Yeti crossings: at seeded-random moments a yeti stomps across the arena,
 * through the picture. It meanders, stops to look around and suddenly charges,
 * so it's hard to predict. Touching it knocks you over (and, by default,
 * erases your drawing). Fully deterministic: every player with the same round
 * seed meets the same yeti at the same tick doing the same things.
 */
import { dsin } from '../engine/dmath';
import { TICK_RATE } from '../engine/loop';

export type YetiErase = 'all' | 'chunk' | 'none';

export interface YetiSettings {
  /** Yeti crossings per round, at random moments. */
  crossings: number;
  /** Base walking speed (px/s). Walks vary around it; charges are ~2× faster. */
  speed: number;
  /** Warning time before the yeti appears (s). */
  warning: number;
  /** What a yeti hit does to your drawing. */
  erase: YetiErase;
}

export const DEFAULT_YETI: Readonly<YetiSettings> = Object.freeze({
  crossings: 2,
  speed: 55,
  warning: 1.5,
  erase: 'all' as YetiErase,
});

export const YETI_RADIUS = 9;
/** Radius (px) wiped around the skier when erase = 'chunk'. */
export const YETI_CHUNK_RADIUS = 60;
/** Distance outside the arena where yetis start and finish. */
const OFFSCREEN = 20;
/** First crossing never starts before this (s); last one leaves this much time to cross (s). */
const QUIET_START = 10;
const END_MARGIN = 6;
const MIN_GAP = 8;

export type YetiPhase = 'waiting' | 'warning' | 'walking' | 'gone';
export type YetiMode = 'walk' | 'pause' | 'charge';

export interface Yeti {
  /** Play tick at which the yeti steps into view. */
  enterTick: number;
  warnTick: number;
  x: number;
  y: number;
  /** Unit direction of travel. */
  dx: number;
  dy: number;
  /** Waypoints: through the picture, then out the far side. */
  aimX: number;
  aimY: number;
  exitX: number;
  exitY: number;
  passedAim: boolean;
  phase: YetiPhase;
  mode: YetiMode;
  modeTicks: number;
  /** Current walking speed (px/s). */
  speed: number;
  /** Sideways bias for the current walk (-1..1). */
  bias: number;
  /** Has it been fully inside the arena yet? */
  entered: boolean;
  walkTicks: number;
  /** Per-yeti PRNG state (mulberry32). */
  rng: number;
  /** Where the warning marker is shown (clamped inside the arena). */
  warnX: number;
  warnY: number;
}

/** mulberry32 step on a stored state (keeps yetis plain data). */
function rand(y: { rng: number }): number {
  y.rng = (y.rng + 0x6d2b79f5) >>> 0;
  let t = y.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Plans the round's crossings at irregular moments (min 8 s apart). */
export function planYetis(
  seed: number,
  s: YetiSettings,
  timeLimit: number,
  arenaW: number,
  arenaH: number,
  focusX: number,
  focusY: number,
): Yeti[] {
  const plan = { rng: (seed ^ 0x9e3779b9) >>> 0 };
  const n = Math.max(0, Math.round(s.crossings));
  const lo = QUIET_START;
  const hi = Math.max(lo, timeLimit - END_MARGIN);

  // Random, irregular entry times with a minimum gap (deterministic retries).
  let times: number[] = [];
  for (let attempt = 0; attempt < 30; attempt++) {
    times = Array.from({ length: n }, () => lo + rand(plan) * (hi - lo)).sort((a, b) => a - b);
    if (times.every((t, i) => i === 0 || t - times[i - 1] >= MIN_GAP)) break;
    if (attempt === 29) times = Array.from({ length: n }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / Math.max(1, n));
  }

  return times.map((time, i) => {
    const enterTick = Math.round(time * TICK_RATE);
    const side = Math.floor(rand(plan) * 4); // 0 left, 1 right, 2 top, 3 bottom
    const along = (len: number) => 30 + rand(plan) * (len - 60);
    let x: number, y: number, exitX: number, exitY: number;
    if (side === 0) { x = -OFFSCREEN; y = along(arenaH); exitX = arenaW + OFFSCREEN; exitY = along(arenaH); }
    else if (side === 1) { x = arenaW + OFFSCREEN; y = along(arenaH); exitX = -OFFSCREEN; exitY = along(arenaH); }
    else if (side === 2) { x = along(arenaW); y = -OFFSCREEN; exitX = along(arenaW); exitY = arenaH + OFFSCREEN; }
    else { x = along(arenaW); y = arenaH + OFFSCREEN; exitX = along(arenaW); exitY = -OFFSCREEN; }
    const aimX = focusX + (rand(plan) - 0.5) * 120;
    const aimY = focusY + (rand(plan) - 0.5) * 90;
    const d = Math.sqrt((aimX - x) ** 2 + (aimY - y) ** 2) || 1;
    return {
      enterTick,
      warnTick: enterTick - Math.round(s.warning * TICK_RATE),
      x, y,
      dx: (aimX - x) / d,
      dy: (aimY - y) / d,
      aimX, aimY, exitX, exitY,
      passedAim: false,
      phase: 'waiting' as YetiPhase,
      mode: 'walk' as YetiMode,
      modeTicks: Math.round(TICK_RATE * 1.2),
      speed: s.speed,
      bias: 0,
      entered: false,
      walkTicks: 0,
      rng: (seed * 31 + i * 7919 + 1) >>> 0,
      warnX: Math.min(arenaW - 10, Math.max(10, x)),
      warnY: Math.min(arenaH - 10, Math.max(10, y)),
    };
  });
}

export type YetiEvent = 'yetiWarn' | 'yetiEnter' | 'yetiCharge';

/** Choose the yeti's next behaviour. */
function nextMode(y: Yeti, base: number, events: YetiEvent[]): void {
  const r = rand(y);
  if (y.entered && r < 0.2) {
    y.mode = 'pause';
    y.speed = 0;
    y.modeTicks = Math.round((0.3 + rand(y) * 0.4) * TICK_RATE);
  } else if (y.entered && r < 0.45) {
    y.mode = 'charge';
    y.speed = base * (1.9 + rand(y) * 0.5);
    y.modeTicks = Math.round((0.5 + rand(y) * 0.35) * TICK_RATE);
    events.push('yetiCharge');
  } else {
    y.mode = 'walk';
    y.speed = base * (0.75 + rand(y) * 0.55);
    y.bias = (rand(y) - 0.5) * 1.6;
    y.modeTicks = Math.round((0.8 + rand(y) * 1.4) * TICK_RATE);
  }
}

/** Advance all yetis by one play tick; returns events raised this tick. */
export function stepYetis(
  yetis: Yeti[],
  playTick: number,
  base: number,
  arenaW: number,
  arenaH: number,
): YetiEvent[] {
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
    if (y.phase !== 'walking') continue;
    y.walkTicks++;

    if (--y.modeTicks <= 0) nextMode(y, base, events);

    // Steer toward the current waypoint, with a sideways bias and a sway.
    const gx = y.passedAim ? y.exitX : y.aimX;
    const gy = y.passedAim ? y.exitY : y.aimY;
    let tx = gx - y.x;
    let ty = gy - y.y;
    const td = Math.sqrt(tx * tx + ty * ty) || 1;
    if (!y.passedAim && td < 24) y.passedAim = true;
    tx /= td;
    ty /= td;
    if (y.mode !== 'charge') {
      const sway = y.bias + 0.5 * dsin(y.walkTicks * 0.09);
      const px = -ty;
      const py = tx;
      tx += px * sway;
      ty += py * sway;
    }
    // Turn gradually (charges keep a straight line).
    const k = y.mode === 'charge' ? 0 : 0.06;
    let nx = y.dx * (1 - k) + tx * k;
    let ny = y.dy * (1 - k) + ty * k;
    const nd = Math.sqrt(nx * nx + ny * ny) || 1;
    nx /= nd;
    ny /= nd;
    y.dx = nx;
    y.dy = ny;
    y.x += (nx * y.speed) / TICK_RATE;
    y.y += (ny * y.speed) / TICK_RATE;

    const inside = y.x > 0 && y.y > 0 && y.x < arenaW && y.y < arenaH;
    if (inside) y.entered = true;
    const out = y.x < -OFFSCREEN - 4 || y.y < -OFFSCREEN - 4 || y.x > arenaW + OFFSCREEN + 4 || y.y > arenaH + OFFSCREEN + 4;
    if ((y.entered && out) || y.walkTicks > 30 * TICK_RATE) y.phase = 'gone';
  }
  return events;
}
