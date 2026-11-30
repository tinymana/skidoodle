import { describe, expect, it } from 'vitest';
import { dcos, dsin, PI, wrapAngle } from '../src/engine/dmath';
import { FixedStepAccumulator } from '../src/engine/loop';

describe('deterministic math', () => {
  it('approximates sin/cos closely', () => {
    for (let a = -10; a <= 10; a += 0.137) {
      expect(Math.abs(dsin(a) - Math.sin(a))).toBeLessThan(2e-3);
      expect(Math.abs(dcos(a) - Math.cos(a))).toBeLessThan(2e-3);
    }
  });
  it('is exact at cardinal angles', () => {
    expect(dsin(0)).toBe(0);
    expect(dcos(0)).toBeCloseTo(1, 12);
    expect(dsin(PI / 2)).toBeCloseTo(1, 12);
  });
  it('wraps angles to (-PI, PI]', () => {
    expect(wrapAngle(3 * PI)).toBeCloseTo(PI);
    expect(wrapAngle(-3 * PI / 2)).toBeCloseTo(PI / 2);
  });
});

describe('fixed timestep', () => {
  it('runs 60 ticks per second regardless of frame rate', () => {
    for (const fps of [30, 60, 144, 240]) {
      const acc = new FixedStepAccumulator();
      let ticks = 0;
      for (let i = 0; i < fps * 5; i++) ticks += acc.advance(1000 / fps);
      expect(Math.abs(ticks - 300)).toBeLessThanOrEqual(1);
    }
  });
  it('caps catch-up after long stalls', () => {
    const acc = new FixedStepAccumulator();
    expect(acc.advance(5000)).toBe(10);
  });
});
