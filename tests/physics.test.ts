import { describe, expect, it } from 'vitest';
import { Btn } from '../src/engine/input';
import { PI } from '../src/engine/dmath';
import type { Arena } from '../src/ski/collision';
import { DEFAULT_SKI_PARAMS } from '../src/ski/params';
import { createSkier, facing8, speedOf, stepSkier, turnRate } from '../src/ski/physics';
import { DIRS } from './helpers';

const P = { ...DEFAULT_SKI_PARAMS };
const open: Arena = { width: 10000, height: 10000, obstacles: [] };

function run(s: ReturnType<typeof createSkier>, input: number, n: number, arena = open) {
  for (let i = 0; i < n; i++) stepSkier(s, input, P, arena);
}

describe('skiing physics', () => {
  it('accelerates in the held direction up to max speed', () => {
    const s = createSkier(5000, 5000, PI / 2);
    run(s, DIRS.S, 30);
    expect(s.vy).toBeGreaterThan(50);
    run(s, DIRS.S, 600);
    expect(speedOf(s)).toBeLessThanOrEqual(P.maxSpeed + 1e-9);
    expect(speedOf(s)).toBeGreaterThan(P.maxSpeed * 0.8);
  });

  it('coasts with momentum and slows by friction', () => {
    const s = createSkier(5000, 5000, 0);
    run(s, DIRS.E, 120);
    const v0 = speedOf(s);
    run(s, 0, 60);
    const v1 = speedOf(s);
    expect(v1).toBeLessThan(v0);
    expect(v1).toBeGreaterThan(v0 * 0.4); // still gliding
  });

  it('snowplow brakes much harder than coasting', () => {
    const a = createSkier(5000, 5000, 0);
    const b = createSkier(5000, 5000, 0);
    run(a, DIRS.E, 120);
    run(b, DIRS.E, 120);
    run(a, 0, 30);
    run(b, Btn.Brake, 30);
    expect(speedOf(b)).toBeLessThan(speedOf(a) * 0.7);
  });

  it('turning radius grows with speed', () => {
    const slow = turnRate(30, P, false);
    const fast = turnRate(180, P, false);
    expect(30 / slow).toBeLessThan(180 / fast);
    expect(turnRate(100, P, true)).toBeGreaterThan(turnRate(100, P, false));
  });

  it('turns gradually rather than snapping', () => {
    const s = createSkier(5000, 5000, 0);
    run(s, DIRS.E, 120);
    run(s, DIRS.S, 1);
    expect(s.heading).toBeGreaterThan(0);
    expect(s.heading).toBeLessThan(PI / 4);
  });

  it('drifts sideways briefly after a turn (slippery)', () => {
    const s = createSkier(5000, 5000, 0);
    run(s, DIRS.E, 120);
    run(s, DIRS.S, 20);
    // Velocity direction lags the heading.
    const velAngle = Math.atan2(s.vy, s.vx);
    expect(s.heading - velAngle).toBeGreaterThan(0.05);
  });

  it('can move freely in every direction (no forced downhill)', () => {
    for (const d of Object.values(DIRS)) {
      const s = createSkier(5000, 5000, PI / 2);
      run(s, d, 180);
      const moved = Math.sqrt((s.x - 5000) ** 2 + (s.y - 5000) ** 2);
      expect(moved).toBeGreaterThan(100);
    }
    const idle = createSkier(5000, 5000);
    run(idle, 0, 120);
    expect(idle.x).toBe(5000);
    expect(idle.y).toBe(5000);
  });

  it('jumps for a fixed airtime and lands', () => {
    const s = createSkier(5000, 5000, 0);
    run(s, DIRS.E, 30);
    stepSkier(s, DIRS.E | Btn.Jump, P, open);
    expect(s.mode).toBe('air');
    expect(s.events).toContain('jump');
    const air = Math.round(P.jumpTime * 60);
    run(s, DIRS.E, air - 1);
    expect(s.mode).toBe('air');
    run(s, DIRS.E, 1);
    expect(s.mode).toBe('ski');
    expect(s.events).toContain('land');
  });

  it('crashes into trees, recovers, and is briefly invulnerable', () => {
    const arena: Arena = { width: 400, height: 400, obstacles: [{ kind: 'tree', x: 200, y: 100 }] };
    const s = createSkier(100, 100, 0);
    let crashed = false;
    for (let i = 0; i < 120 && !crashed; i++) {
      stepSkier(s, DIRS.E, P, arena);
      crashed = s.mode === 'crashed';
    }
    expect(crashed).toBe(true);
    run(s, 0, Math.round(P.crashTime * 60), arena);
    expect(s.mode).toBe('ski');
    expect(s.graceTicks).toBeGreaterThan(0);
  });

  it('can jump over rocks but not trees', () => {
    for (const [kind, expectCrash] of [['rock', false], ['tree', true]] as const) {
      const arena: Arena = { width: 400, height: 400, obstacles: [{ kind, x: 200, y: 100 }] };
      const s = createSkier(100, 100, 0);
      let crashed = false;
      for (let i = 0; i < 150; i++) {
        const nearing = s.x > 200 - 30 && s.x < 200 && s.mode === 'ski';
        stepSkier(s, DIRS.E | (nearing ? Btn.Jump : 0), P, arena);
        if (s.mode === 'crashed') crashed = true;
      }
      expect(crashed).toBe(expectCrash);
    }
  });

  it('stays inside the arena, bouncing off walls', () => {
    const arena: Arena = { width: 200, height: 200, obstacles: [] };
    const s = createSkier(100, 100, 0);
    let bounced = false;
    for (let i = 0; i < 300; i++) {
      stepSkier(s, DIRS.E, P, arena);
      if (s.events.includes('wall')) bounced = true;
      expect(s.x).toBeLessThanOrEqual(200);
    }
    expect(bounced).toBe(true);
  });

  it("'carve' steering: holding a turn key while pushing skis a closed loop", () => {
    const C = { ...P, steering: 'carve' as const };
    const s = createSkier(5000, 5000, 0);
    for (let i = 0; i < 60; i++) stepSkier(s, Btn.Up, C, open);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, travelled = 0;
    for (let i = 0; i < 600; i++) {
      const px = s.x, py = s.y;
      stepSkier(s, Btn.Right | (speedOf(s) < 80 ? Btn.Up : 0), C, open);
      travelled += Math.sqrt((s.x - px) ** 2 + (s.y - py) ** 2);
      if (i > 120) {
        minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
        minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
      }
    }
    expect(travelled).toBeGreaterThan(600); // kept moving...
    expect(maxX - minX).toBeLessThan(120); // ...round a bounded loop
    expect(maxY - minY).toBeLessThan(120);
  });

  it("'carve' steering: down snowplows", () => {
    const C = { ...P, steering: 'carve' as const };
    const s = createSkier(5000, 5000, 0);
    for (let i = 0; i < 60; i++) stepSkier(s, Btn.Up, C, open);
    stepSkier(s, Btn.Down, C, open);
    expect(s.braking).toBe(true);
  });

  it('maps headings to 8 sprite directions', () => {
    expect(facing8(0)).toBe(0);
    expect(facing8(PI / 2)).toBe(2);
    expect(facing8(PI)).toBe(4);
    expect(facing8(-PI / 2)).toBe(6);
    expect(facing8(-PI / 4)).toBe(7);
  });
});
