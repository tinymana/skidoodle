import { describe, expect, it } from 'vitest';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../src/game/constants';
import { CELL, PaintGrid } from '../src/paint/grid';
import { colorIndex } from '../src/paint/palette';
import { Scorer } from '../src/paint/scoring';
import { rasterizeTemplate } from '../src/templates/rasterize';
import { validateTemplate } from '../src/templates/validate';
import { SMILEY } from './helpers';

const BLUE = colorIndex('blue');
const RED = colorIndex('red');

function setup() {
  const masks = rasterizeTemplate(SMILEY, ARENA_WIDTH, ARENA_HEIGHT);
  const grid = new PaintGrid(ARENA_WIDTH, ARENA_HEIGHT);
  const scorer = new Scorer(masks);
  grid.onChange(scorer.onCellChange);
  return { masks, grid, scorer };
}

describe('paint grid', () => {
  it('paints a continuous stroke with no gaps at any speed', () => {
    const g = new PaintGrid(200, 100);
    g.stampSegment(10, 50, 190, 50, 3, BLUE);
    const row = Math.floor(50 / CELL);
    for (let c = Math.ceil(12 / CELL); c < Math.floor(188 / CELL); c++) expect(g.cells[row * g.cols + c]).toBe(BLUE);
  });
  it('stamps a disc of the requested width', () => {
    const g = new PaintGrid(100, 100);
    g.stampDisc(50, 50, 6, RED);
    const painted = g.cells.reduce((n, v) => n + (v ? 1 : 0), 0);
    const expected = (Math.PI * 36) / (CELL * CELL);
    expect(Math.abs(painted - expected) / expected).toBeLessThan(0.25);
  });
});

describe('smiley template', () => {
  it('is valid and rasterises to a sensible mask', () => {
    validateTemplate(SMILEY);
    const m = rasterizeTemplate(SMILEY, ARENA_WIDTH, ARENA_HEIGHT);
    expect(m.requiredCount).toBeGreaterThan(800);
    expect(m.requiredCount).toBeLessThan(4000);
    // Tolerance never overlaps target.
    for (let i = 0; i < m.target.length; i++) expect(m.target[i] && m.tolerance[i]).toBeFalsy();
  });
  it('rasterisation is deterministic', () => {
    const a = rasterizeTemplate(SMILEY, ARENA_WIDTH, ARENA_HEIGHT);
    const b = rasterizeTemplate(SMILEY, ARENA_WIDTH, ARENA_HEIGHT);
    expect(Array.from(a.target)).toEqual(Array.from(b.target));
  });
});

describe('accuracy scoring', () => {
  it('a perfect painting scores 100%', () => {
    const { masks, grid, scorer } = setup();
    masks.target.forEach((c, i) => c && grid.set(i, c));
    expect(scorer.snapshot().accuracy).toBe(1);
  });

  it('an empty canvas scores 0%', () => {
    const { scorer } = setup();
    expect(scorer.snapshot().accuracy).toBe(0);
  });

  it('painting the entire canvas scores very low', () => {
    const { grid, scorer } = setup();
    for (let i = 0; i < grid.cells.length; i++) grid.set(i, BLUE);
    const s = scorer.snapshot();
    expect(s.coverage).toBe(1);
    expect(s.accuracy).toBeLessThan(0.1);
  });

  it('the wrong colour earns nothing and counts as stray', () => {
    const { masks, grid, scorer } = setup();
    masks.target.forEach((c, i) => c && grid.set(i, RED));
    const s = scorer.snapshot();
    expect(s.correct).toBe(0);
    expect(s.stray).toBe(masks.requiredCount);
    expect(s.accuracy).toBe(0);
  });

  it('paint in the tolerance band is neutral', () => {
    const { masks, grid, scorer } = setup();
    masks.target.forEach((c, i) => c && grid.set(i, c));
    masks.tolerance.forEach((t, i) => t && grid.set(i, BLUE));
    expect(scorer.snapshot().accuracy).toBe(1);
  });

  it('stray paint lowers accuracy proportionally', () => {
    const { masks, grid, scorer } = setup();
    masks.target.forEach((c, i) => c && grid.set(i, c));
    let added = 0;
    for (let i = 0; i < grid.cells.length && added < 200; i++) {
      if (!masks.target[i] && !masks.tolerance[i]) {
        grid.set(i, BLUE);
        added++;
      }
    }
    const s = scorer.snapshot();
    expect(s.accuracy).toBeCloseTo(masks.requiredCount / (masks.requiredCount + 0.5 * 200), 10);
  });

  it('incremental counts match a full recount after overpainting', () => {
    const { masks, grid, scorer } = setup();
    for (let k = 0; k < 400; k++) grid.stampDisc((k * 37) % 480, (k * 53) % 336, 6, k % 3 ? BLUE : RED);
    const fresh = new Scorer(masks);
    fresh.recount(grid.cells);
    expect(scorer.correct).toBe(fresh.correct);
    expect(scorer.stray).toBe(fresh.stray);
  });
});
