import { describe, expect, it } from 'vitest';
import { Btn } from '../src/engine/input';
import { mulberry32 } from '../src/engine/rng';
import { replayRound, Round } from '../src/game/round';
import { getTemplate } from '../src/templates/registry';
import { config, DIRS, hashBytes } from './helpers';

describe('round flow', () => {
  it('runs a quick 3-2-1 countdown (1.8 s) with a beep per number before play', () => {
    const r = new Round(config());
    let beeps = 0;
    let ticks = 0;
    const shown: number[] = [];
    while (r.phase === 'countdown') {
      if (!shown.includes(r.countdownNumber)) shown.push(r.countdownNumber);
      r.step(DIRS.S);
      ticks++;
      beeps += r.events.filter((e) => e === 'countdownBeep').length;
    }
    expect(ticks).toBe(108);
    expect(beeps).toBe(3);
    expect(shown).toEqual([3, 2, 1]);
    expect(r.events).toContain('go');
    // No movement during countdown.
    expect(r.skier.x).toBe(r.config.template.spawn.x);
  });

  it('times out after the limit', () => {
    const r = new Round(config({ timeLimit: 2, countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    for (let i = 0; i < 119; i++) r.step(0);
    expect(r.phase).toBe('playing');
    r.step(0);
    expect(r.phase).toBe('timeup');
  });

  it('paints only when paint is on and skis are on the snow', () => {
    const r = new Round(config({ countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    const painted = () => r.grid.cells.reduce((n, v) => n + (v ? 1 : 0), 0);
    expect(r.paintOn).toBe(false); // paint starts off
    for (let i = 0; i < 30; i++) r.step(DIRS.N);
    expect(painted()).toBe(0);
    r.step(DIRS.N | Btn.TogglePaint); // paint on
    for (let i = 0; i < 10; i++) r.step(DIRS.N);
    const before = painted();
    expect(before).toBeGreaterThan(0);
    r.step(DIRS.N | Btn.Jump);
    for (let i = 0; i < 20; i++) r.step(DIRS.N);
    expect(painted()).toBe(before); // airborne: no paint
  });

  it("Q cycles through the picture's colours in practice", () => {
    const t = getTemplate('christmas-tree'); // green, yellow, red
    const r = new Round(config({ template: t, countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    const seen = [r.color];
    for (let i = 0; i < 3; i++) {
      r.step(Btn.CycleColor);
      seen.push(r.color);
    }
    expect(seen).toEqual([3, 4, 1, 3]); // green → yellow → red → green
  });

  it('skiing through a paint bucket switches colour instantly; the eraser removes paint', () => {
    const t = getTemplate('christmas-tree');
    const r = new Round(config({ template: t, countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    const red = t.stations.find((s) => s.color === 'red')!;
    r.skier.x = red.x;
    r.skier.y = red.y;
    r.step(0);
    expect(r.color).toBe(1); // red
    expect(r.events).toContain('station');
    // Paint a stroke, then erase it. (Teleports happen with paint off.)
    r.skier.x = 240;
    r.skier.y = 300;
    r.skier.heading = 0;
    r.step(0);
    r.step(Btn.TogglePaint);
    for (let i = 0; i < 20; i++) r.step(DIRS.E);
    const painted = () => r.grid.cells.reduce((n, v) => n + (v ? 1 : 0), 0);
    const before = painted();
    expect(before).toBeGreaterThan(30);
    const eraser = t.stations.find((s) => s.color === 'eraser')!;
    r.skier.x = eraser.x;
    r.skier.y = eraser.y;
    r.skier.vx = r.skier.vy = 0;
    r.step(Btn.TogglePaint); // paint off while we travel back
    expect(r.color).toBe(0);
    r.skier.x = 240;
    r.skier.y = 300;
    r.skier.vx = r.skier.vy = 0;
    r.skier.heading = 0;
    r.step(0);
    r.step(Btn.TogglePaint);
    for (let i = 0; i < 20; i++) r.step(DIRS.E);
    expect(painted()).toBe(0);
  });

  it('a jumping skier does not pick up a bucket', () => {
    const t = getTemplate('christmas-tree');
    const r = new Round(config({ template: t, countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    r.step(Btn.Jump);
    const red = t.stations.find((s) => s.color === 'red')!;
    r.skier.x = red.x;
    r.skier.y = red.y;
    r.step(0);
    expect(r.color).toBe(3); // still green
  });

  it('is fully deterministic: replaying the input log reproduces the painting', () => {
    const rnd = mulberry32(42);
    const r = new Round(config({ countdown: 0.1, timeLimit: 30 }));
    while (r.phase === 'countdown') r.step(0);
    let held = 0;
    while (r.phase === 'playing') {
      if (rnd() < 0.05) held = Object.values(DIRS)[Math.floor(rnd() * 8)] | (rnd() < 0.2 ? Btn.Brake : 0);
      const extra = (rnd() < 0.01 ? Btn.Jump : 0) | (rnd() < 0.01 ? Btn.TogglePaint : 0);
      r.step(held | extra);
    }
    const replay = replayRound(config({ countdown: 0.1, timeLimit: 30 }), r.inputLog);
    expect(hashBytes(replay.grid.cells)).toBe(hashBytes(r.grid.cells));
    expect(replay.skier.x).toBe(r.skier.x);
    expect(replay.score().accuracy).toBe(r.score().accuracy);
  });

  it('reaching 90% opens the finish gate; only skiing through it stops the clock', () => {
    const r = new Round(config({ countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    r.masks.target.forEach((c, i) => c && r.grid.set(i, c)); // a perfect painting
    r.step(0);
    expect(r.events).toContain('gateOpen');
    expect(r.gateOpen).toBe(true);
    for (let i = 0; i < 60; i++) r.step(0);
    expect(r.phase).toBe('playing'); // still running until the gate
    // Stray paint on the way to the gate lowers accuracy but doesn't lock the gate.
    for (let i = 0; i < r.grid.cells.length; i += 3) if (!r.masks.target[i] && !r.masks.tolerance[i]) r.grid.set(i, 1);
    r.step(0);
    expect(r.score().accuracy).toBeLessThan(0.9);
    expect(r.gateOpen).toBe(true);
    expect(r.events).not.toContain('gateClose');
    r.grid.clear();
    r.masks.target.forEach((c, i) => c && r.grid.set(i, c));
    r.step(0);
    const t = r.playTicks;
    r.skier.x = r.finish.x;
    r.skier.y = r.finish.y + 4;
    r.step(0);
    expect(r.phase).toBe('finished');
    expect(r.finishTick).toBe(t + 1);
    expect(r.finishAccuracy).toBe(1);
    expect(r.qualified).toBe(true);
  });

  it('crossing the finish below 90% still ends the round, but unranked', () => {
    const r = new Round(config({ countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    // Paint about half the picture.
    let n = 0;
    r.masks.target.forEach((c, i) => c && n++ % 2 === 0 && r.grid.set(i, c));
    for (let i = 0; i < 90; i++) r.step(0);
    r.skier.x = r.finish.x;
    r.skier.y = r.finish.y;
    r.step(0);
    expect(r.phase).toBe('finished');
    expect(r.finishTick).toBe(91);
    expect(r.finishAccuracy!).toBeGreaterThan(0.2);
    expect(r.finishAccuracy!).toBeLessThan(0.9);
    expect(r.qualified).toBe(false);
  });

  it('with almost nothing painted, the finish line says "paint more first" instead of ending', () => {
    const r = new Round(config({ countdown: 0.1 }));
    while (r.phase === 'countdown') r.step(0);
    r.skier.x = r.finish.x;
    r.skier.y = r.finish.y;
    r.step(0);
    expect(r.phase).toBe('playing');
    expect(r.events).toContain('finishTooEarly');
    r.step(0);
    expect(r.events).not.toContain('finishTooEarly'); // once per visit, not every tick
  });
});
