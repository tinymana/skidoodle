import { describe, expect, it } from 'vitest';
import { Btn } from '../src/engine/input';
import { TICK_RATE } from '../src/engine/loop';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../src/game/constants';
import { replayRound, Round } from '../src/game/round';
import { DEFAULT_YETI, planYetis } from '../src/game/yeti';
import { config, DIRS, hashBytes } from './helpers';

const yetiOn = (seed: number, extra = {}) =>
  config({ seed, countdown: 0.1, yeti: { ...DEFAULT_YETI }, ...extra });

function playIdle(r: Round): string[] {
  const events: string[] = [];
  while (r.phase === 'countdown') r.step(0);
  while (r.phase === 'playing') {
    r.step(0);
    events.push(...r.events);
  }
  return events;
}

describe('yeti crossings', () => {
  it('plans 2 crossings in a 60 s round, both early enough to fully cross', () => {
    for (let seed = 1; seed < 50; seed++) {
      const ys = planYetis(seed, DEFAULT_YETI, 60, ARENA_WIDTH, ARENA_HEIGHT, 240, 168);
      expect(ys).toHaveLength(2);
      expect(ys[0].enterTick).toBeGreaterThanOrEqual(10 * TICK_RATE);
      expect(ys[1].enterTick).toBeLessThan(56 * TICK_RATE);
    }
  });

  it('plans 2 crossings per round, spread through the round, after a quiet start', () => {
    for (let seed = 1; seed < 50; seed++) {
      const ys = planYetis(seed, DEFAULT_YETI, 90, ARENA_WIDTH, ARENA_HEIGHT, 240, 168);
      expect(ys).toHaveLength(2);
      expect(ys[0].enterTick).toBeGreaterThanOrEqual(10 * TICK_RATE);
      expect(ys[1].enterTick).toBeGreaterThan(ys[0].enterTick);
      expect(ys[1].enterTick).toBeLessThan(90 * TICK_RATE);
      for (const y of ys) expect(y.warnTick).toBe(y.enterTick - DEFAULT_YETI.warning * TICK_RATE);
    }
    expect(planYetis(1, { ...DEFAULT_YETI, crossings: 0 }, 90, 480, 336, 240, 168)).toHaveLength(0);
  });

  it('is identical for the same seed and different for different seeds', () => {
    const a = planYetis(7, DEFAULT_YETI, 90, 480, 336, 240, 168);
    const b = planYetis(7, DEFAULT_YETI, 90, 480, 336, 240, 168);
    const c = planYetis(8, DEFAULT_YETI, 90, 480, 336, 240, 168);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('warns, walks through the arena (past the picture) and leaves', () => {
    const r = new Round(yetiOn(3));
    const events = playIdle(r);
    expect(events.filter((e) => e === 'yetiWarn')).toHaveLength(2);
    expect(events.filter((e) => e === 'yetiEnter')).toHaveLength(2);
    for (const y of r.yetis) expect(y.phase).toBe('gone');
    // Each path passes near the picture centre.
    for (const y of r.yetis) {
      const t = (240 - y.x0) * y.dx + (166 - y.y0) * y.dy;
      const px = y.x0 + y.dx * t - 240;
      const py = y.y0 + y.dy * t - 166;
      expect(Math.sqrt(px * px + py * py)).toBeLessThan(80);
    }
  });

  it('the warning always comes before the yeti appears', () => {
    const r = new Round(yetiOn(11));
    const events = playIdle(r);
    const firstWarn = events.indexOf('yetiWarn');
    const firstEnter = events.indexOf('yetiEnter');
    expect(firstWarn).toBeGreaterThanOrEqual(0);
    expect(firstWarn).toBeLessThan(firstEnter);
  });

  it('knocks the skier over on contact and counts the wipeout; jumping does not help', () => {
    const r = new Round(yetiOn(5));
    while (r.phase === 'countdown') r.step(0);
    // Park the skier on the first yeti's path, then wait (and try jumping).
    const y = r.yetis[0];
    const t = (240 - y.x0) * y.dx + (166 - y.y0) * y.dy;
    r.skier.x = y.x0 + y.dx * t;
    r.skier.y = y.y0 + y.dy * t;
    let hit = false;
    while (r.phase === 'playing' && !hit) {
      r.step(r.playTicks % 40 === 0 ? Btn.Jump : 0);
      if (r.events.includes('yetiHit')) hit = true;
    }
    expect(hit).toBe(true);
    expect(r.skier.mode).toBe('crashed');
    expect(r.yetiHits).toBe(1);
  });

  it('rounds with yetis still replay bit-for-bit from seed + inputs', () => {
    const cfg = yetiOn(21, { timeLimit: 60 });
    const r = new Round(cfg);
    while (r.phase === 'countdown') r.step(0);
    const moves = Object.values(DIRS);
    while (r.phase === 'playing') r.step(moves[Math.floor(r.playTicks / 45) % moves.length]);
    const replay = replayRound(cfg, r.inputLog);
    expect(hashBytes(replay.grid.cells)).toBe(hashBytes(r.grid.cells));
    expect(replay.yetiHits).toBe(r.yetiHits);
    expect(replay.skier.x).toBe(r.skier.x);
  });
});
