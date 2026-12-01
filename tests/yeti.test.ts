import { describe, expect, it } from 'vitest';
import { Btn } from '../src/engine/input';
import { TICK_RATE } from '../src/engine/loop';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../src/game/constants';
import { replayRound, Round } from '../src/game/round';
import { DEFAULT_YETI, planYetis } from '../src/game/yeti';
import { config, DIRS, hashBytes } from './helpers';

const yetiOn = (seed: number, extra = {}) =>
  config({ seed, countdown: 0.1, yeti: { ...DEFAULT_YETI }, ...extra });

function playIdle(r: Round, cb?: () => void): string[] {
  const events: string[] = [];
  while (r.phase === 'countdown') r.step(0);
  while (r.phase === 'playing') {
    r.step(0);
    events.push(...r.events);
    cb?.();
  }
  return events;
}

/** Park the skier far from everything so idle tests don't get hit. */
function parkSkier(r: Round) {
  r.skier.x = 4;
  r.skier.y = 4;
}

describe('yeti crossings', () => {
  it('plans 2 crossings at irregular moments: after 10 s, at least 8 s apart, 6 s before the end', () => {
    const gaps = new Set<number>();
    for (let seed = 1; seed < 80; seed++) {
      const ys = planYetis(seed, DEFAULT_YETI, 60, ARENA_WIDTH, ARENA_HEIGHT, 240, 168);
      expect(ys).toHaveLength(2);
      expect(ys[0].enterTick).toBeGreaterThanOrEqual(10 * TICK_RATE);
      expect(ys[1].enterTick - ys[0].enterTick).toBeGreaterThanOrEqual(8 * TICK_RATE - 1);
      expect(ys[1].enterTick).toBeLessThanOrEqual(54 * TICK_RATE);
      for (const y of ys) expect(y.warnTick).toBe(y.enterTick - DEFAULT_YETI.warning * TICK_RATE);
      gaps.add(Math.round((ys[1].enterTick - ys[0].enterTick) / TICK_RATE));
    }
    expect(gaps.size).toBeGreaterThan(10); // timing genuinely varies
    expect(planYetis(1, { ...DEFAULT_YETI, crossings: 0 }, 60, 480, 336, 240, 168)).toHaveLength(0);
  });

  it('is identical for the same seed and different for different seeds', () => {
    const a = planYetis(7, DEFAULT_YETI, 60, 480, 336, 240, 168);
    const b = planYetis(7, DEFAULT_YETI, 60, 480, 336, 240, 168);
    const c = planYetis(8, DEFAULT_YETI, 60, 480, 336, 240, 168);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('warns first, then wanders through the picture, pausing and charging, and leaves', () => {
    let modes = new Set<string>();
    let closest = Infinity;
    let charges = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const r = new Round(yetiOn(seed));
      const events = playIdle(r, () => {
        parkSkier(r);
        for (const y of r.yetis) {
          if (y.phase !== 'walking') continue;
          modes.add(y.mode);
          closest = Math.min(closest, Math.hypot(y.x - 240, y.y - 166));
        }
      });
      expect(events.indexOf('yetiWarn')).toBeLessThan(events.indexOf('yetiEnter'));
      expect(events.filter((e) => e === 'yetiEnter')).toHaveLength(2);
      charges += events.filter((e) => e === 'yetiCharge').length;
      // Yetis that had time to cross have left (a late one may still be on screen at time-up).
      for (const y of r.yetis) if (y.enterTick < r.playTicks - 20 * TICK_RATE) expect(y.phase).toBe('gone');
    }
    expect([...modes].sort()).toEqual(['charge', 'pause', 'walk']);
    expect(charges).toBeGreaterThan(0);
    expect(closest).toBeLessThan(60); // it goes through the picture
  });

  it('does not walk in a straight line', () => {
    const r = new Round(yetiOn(4));
    const headings: number[] = [];
    playIdle(r, () => {
      parkSkier(r);
      const y = r.yetis[0];
      if (y.phase === 'walking') headings.push(Math.atan2(y.dy, y.dx));
    });
    const spread = Math.max(...headings) - Math.min(...headings);
    expect(spread).toBeGreaterThan(0.3);
  });

  function hitByYeti(seed: number, erase: 'all' | 'chunk' | 'none') {
    const r = new Round(yetiOn(seed, { yeti: { ...DEFAULT_YETI, erase } }));
    while (r.phase === 'countdown') r.step(0);
    // Paint a stroke, then stand in the yeti's way.
    r.step(Btn.TogglePaint);
    for (let i = 0; i < 40; i++) r.step(DIRS.N);
    r.step(Btn.TogglePaint);
    const painted = () => r.grid.cells.reduce((n, v) => n + (v ? 1 : 0), 0);
    const before = painted();
    let hit = false;
    while (r.phase === 'playing' && !hit) {
      const y = r.yetis.find((q) => q.phase === 'walking');
      if (y) {
        // Keep stepping into its path (but not into the finish zone, which ends the round).
        const tx = y.x + y.dx * 14;
        const ty = y.y + y.dy * 14;
        if (Math.abs(tx - r.finish.x) > 40 || ty > r.finish.y + 30) {
          r.skier.x = tx;
          r.skier.y = ty;
        }
      }
      r.step(r.playTicks % 40 === 0 ? Btn.Jump : 0);
      if (r.events.includes('yetiHit')) hit = true;
    }
    return { r, hit, before, after: painted() };
  }

  it('knocks the skier over (no jumping over it) and erases the whole drawing by default', () => {
    const { r, hit, before, after } = hitByYeti(5, 'all');
    expect(hit).toBe(true);
    expect(r.skier.mode).toBe('crashed');
    expect(r.yetiHits).toBe(1);
    expect(before).toBeGreaterThan(50);
    expect(after).toBe(0);
    expect(r.score().accuracy).toBe(0);
  });

  it("erase 'none' keeps the drawing", () => {
    const { hit, before, after } = hitByYeti(5, 'none');
    expect(hit).toBe(true);
    expect(after).toBe(before);
  });

  it('rounds with yetis still replay bit-for-bit from seed + inputs', () => {
    const cfg = yetiOn(21, { timeLimit: 60 });
    const r = new Round(cfg);
    while (r.phase === 'countdown') r.step(0);
    const moves = Object.values(DIRS);
    r.step(Btn.TogglePaint);
    while (r.phase === 'playing') r.step(moves[Math.floor(r.playTicks / 45) % moves.length]);
    const replay = replayRound(cfg, r.inputLog);
    expect(hashBytes(replay.grid.cells)).toBe(hashBytes(r.grid.cells));
    expect(replay.yetiHits).toBe(r.yetiHits);
    expect(replay.skier.x).toBe(r.skier.x);
  });

  it('a yeti hit closes an open finish gate (your drawing is gone)', () => {
    const r = new Round(yetiOn(5));
    while (r.phase === 'countdown') r.step(0);
    r.masks.target.forEach((c, i) => c && r.grid.set(i, c));
    r.step(0);
    expect(r.gateOpen).toBe(true);
    let closed = false;
    while (r.phase === 'playing' && !closed) {
      const y = r.yetis.find((q) => q.phase === 'walking');
      if (y && (Math.abs(y.x - r.finish.x) > 40 || y.y > r.finish.y + 40)) { r.skier.x = y.x + y.dx * 14; r.skier.y = y.y + y.dy * 14; }
      else { r.skier.x = 240; r.skier.y = 300; }
      r.step(0);
      if (r.events.includes('gateClose')) closed = true;
    }
    expect(closed).toBe(true);
    expect(r.gateOpen).toBe(false);
    expect(r.yetiHits).toBe(1);
  });
});
