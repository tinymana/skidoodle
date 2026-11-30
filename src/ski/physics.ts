/**
 * Skier physics — reusable, renderer-agnostic, deterministic.
 *
 * Model: the skier has a facing `heading` and a velocity vector. Steering input
 * names a target direction (8-way); the heading rotates toward it at a rate that
 * falls off with speed (so turning radius grows with speed). Thrust is applied
 * along the heading; velocity is pulled toward the heading by `grip`, leaving a
 * little sideways drift for a slippery feel.
 */
import { Btn, type InputFrame } from '../engine/input';
import { TICK_DT } from '../engine/loop';
import { clamp, dcos, dsin, PI, wrapAngle } from '../engine/dmath';
import { type Arena, hitMover, hitObstacle, SKIER_RADIUS } from './collision';
import type { SkiParams } from './params';

export type SkierMode = 'ski' | 'air' | 'crashed';

export interface SkierState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Facing angle, radians. 0 = east, PI/2 = south (screen coords). */
  heading: number;
  mode: SkierMode;
  /** Ticks remaining in current air/crash mode. */
  modeTicks: number;
  /** Ticks of post-crash invulnerability remaining. */
  graceTicks: number;
  braking: boolean;
  /** Events raised during the last step (for audio/FX; not simulation state). */
  events: SkierEvent[];
}

export type SkierEvent = 'jump' | 'land' | 'crash' | 'recover' | 'wall' | 'hitMover';

export function createSkier(x: number, y: number, heading = PI / 2): SkierState {
  return { x, y, vx: 0, vy: 0, heading, mode: 'ski', modeTicks: 0, graceTicks: 0, braking: false, events: [] };
}

/** Target heading for an 8-way input, or null when no direction is held. */
export function inputHeading(input: InputFrame): number | null {
  const dx = (input & Btn.Right ? 1 : 0) - (input & Btn.Left ? 1 : 0);
  const dy = (input & Btn.Down ? 1 : 0) - (input & Btn.Up ? 1 : 0);
  if (dx === 0 && dy === 0) return null;
  // Lookup instead of atan2 for determinism.
  const k = (dy + 1) * 3 + (dx + 1);
  return HEADINGS[k];
}
const HEADINGS = [
  -0.75 * PI, -0.5 * PI, -0.25 * PI, // up-left, up, up-right
  PI, 0, 0, // left, (none), right
  0.75 * PI, 0.5 * PI, 0.25 * PI, // down-left, down, down-right
];

export function speedOf(s: SkierState): number {
  return Math.sqrt(s.vx * s.vx + s.vy * s.vy);
}

export function turnRate(speed: number, p: SkiParams, braking: boolean): number {
  const base = p.turnRateMax / (1 + speed / p.turnSpeedRef);
  return braking ? base * p.brakeTurnBoost : base;
}

const ticks = (seconds: number) => Math.max(1, Math.round(seconds / TICK_DT));

export function stepSkier(s: SkierState, input: InputFrame, p: SkiParams, arena: Arena): void {
  const dt = TICK_DT;
  s.events = [];
  if (s.graceTicks > 0) s.graceTicks--;

  if (s.mode === 'crashed') {
    s.vx *= 0.8;
    s.vy *= 0.8;
    if (--s.modeTicks <= 0) {
      s.mode = 'ski';
      s.vx = 0;
      s.vy = 0;
      s.graceTicks = ticks(0.6);
      s.events.push('recover');
    }
    s.braking = false;
    return;
  }

  const airborne = s.mode === 'air';
  s.braking = !airborne && !!(input & Btn.Brake || (p.steering === 'carve' && input & Btn.Down));
  let speed = speedOf(s);

  // --- Steering ---------------------------------------------------------
  if (p.steering === 'carve') steerCarve(s, input, p, speed, airborne);
  else steerPoint(s, input, p, speed, airborne);

  // --- Grip: pull velocity toward heading (sideways slip decays) ----------
  if (!airborne) {
    const hx = dcos(s.heading);
    const hy = dsin(s.heading);
    const along = s.vx * hx + s.vy * hy;
    const sideX = s.vx - along * hx;
    const sideY = s.vy - along * hy;
    const keep = Math.max(0, 1 - p.grip * dt);
    // Skis don't go backwards efficiently: reverse motion is scrubbed as drift.
    const alongKept = along >= 0 ? along : along * keep;
    s.vx = alongKept * hx + sideX * keep;
    s.vy = alongKept * hy + sideY * keep;
  }

  // --- Friction / braking -------------------------------------------------
  const decay = airborne ? p.friction * 0.25 : s.braking ? p.brake : p.friction;
  const k = Math.max(0, 1 - decay * dt);
  s.vx *= k;
  s.vy *= k;
  speed = speedOf(s);
  if (speed > p.maxSpeed) {
    const r = p.maxSpeed / speed;
    s.vx *= r;
    s.vy *= r;
  }

  // --- Jump -----------------------------------------------------------------
  if (airborne) {
    if (--s.modeTicks <= 0) {
      s.mode = 'ski';
      s.events.push('land');
    }
  } else if (input & Btn.Jump) {
    s.mode = 'air';
    s.modeTicks = ticks(p.jumpTime);
    s.events.push('jump');
  }

  // --- Integrate + collide ---------------------------------------------------
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  const r = SKIER_RADIUS;
  let hitWall = false;
  if (s.x < r) { s.x = r; s.vx = -s.vx * p.wallBounce; hitWall = true; }
  if (s.x > arena.width - r) { s.x = arena.width - r; s.vx = -s.vx * p.wallBounce; hitWall = true; }
  if (s.y < r) { s.y = r; s.vy = -s.vy * p.wallBounce; hitWall = true; }
  if (s.y > arena.height - r) { s.y = arena.height - r; s.vy = -s.vy * p.wallBounce; hitWall = true; }
  if (hitWall) s.events.push('wall');

  if (s.graceTicks === 0) {
    const mover = hitMover(s.x, s.y, arena.movers);
    const hit = mover ?? hitObstacle(s.x, s.y, s.mode === 'air', arena.obstacles);
    if (mover) s.events.push('hitMover');
    if (hit) {
      s.mode = 'crashed';
      s.modeTicks = ticks(p.crashTime);
      // Knock back from the obstacle a little.
      const dx = s.x - hit.x;
      const dy = s.y - hit.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      s.vx = (dx / d) * 40;
      s.vy = (dy / d) * 40;
      s.events.push('crash');
    }
  }
}

function push(s: SkierState, p: SkiParams): void {
  s.vx += dcos(s.heading) * p.accel * TICK_DT;
  s.vy += dsin(s.heading) * p.accel * TICK_DT;
}

/** 'point' scheme: 8-way input names a target direction to carve toward. */
function steerPoint(s: SkierState, input: InputFrame, p: SkiParams, speed: number, airborne: boolean): void {
  const target = inputHeading(input);
  if (target === null) return;
  const diff = wrapAngle(target - s.heading);
  const maxTurn = turnRate(speed, p, s.braking) * TICK_DT * (airborne ? 0.25 : 1);
  s.heading = wrapAngle(s.heading + clamp(diff, -maxTurn, maxTurn));
  if (airborne) return;
  const absDiff = diff < 0 ? -diff : diff;
  if (absDiff < (75 / 180) * PI) {
    push(s, p);
  } else {
    // Hard carve: scrub some speed so U-turns are possible.
    const k = 1 - p.carveDrag * TICK_DT;
    s.vx *= k;
    s.vy *= k;
  }
}

/** 'carve' scheme: left/right rotate, up pushes, down snowplows. */
function steerCarve(s: SkierState, input: InputFrame, p: SkiParams, speed: number, airborne: boolean): void {
  const turn = (input & Btn.Right ? 1 : 0) - (input & Btn.Left ? 1 : 0);
  if (turn !== 0) {
    const maxTurn = turnRate(speed, p, s.braking) * TICK_DT * (airborne ? 0.25 : 1);
    s.heading = wrapAngle(s.heading + turn * maxTurn);
  }
  if (!airborne && input & Btn.Up) push(s, p);
}

/** Does the skier currently lay paint (on the ground and upright)? */
export function skisOnSnow(s: SkierState): boolean {
  return s.mode === 'ski';
}

/** 8-way facing index for sprites: 0=E,1=SE,2=S,3=SW,4=W,5=NW,6=N,7=NE. */
export function facing8(heading: number): number {
  const a = wrapAngle(heading);
  const idx = Math.floor((a / (2 * PI)) * 8 + 0.5);
  return ((idx % 8) + 8) % 8;
}
