import { describe, expect, it } from 'vitest';
import { ARENA_HEIGHT, ARENA_WIDTH } from '../src/game/constants';
import { DEFAULT_FINISH, GATE_HALF_DEPTH, GATE_HALF_WIDTH, Round } from '../src/game/round';
import { OBSTACLE_RADIUS } from '../src/ski/collision';
import { CELL } from '../src/paint/grid';
import { TEMPLATES } from '../src/templates/registry';
import { rasterizeTemplate } from '../src/templates/rasterize';
import { autopilot, planRoute, touchUp } from './autopilot';
import { runBot } from './bot';
import { config } from './helpers';
import { dumpRound } from './dump';

const TIERS: Record<number, string[]> = {
  1: ['smiley', 'heart', 'star', 'circle', 'lightning', 'triangle'],
  2: ['christmas-tree', 'snowman', 'mushroom', 'flower', 'ice-cream', 'umbrella'],
};

describe('picture library', () => {
  it('has the six Tier 1 and six Tier 2 pictures from the brief', () => {
    for (const [tier, ids] of Object.entries(TIERS)) {
      for (const id of ids) {
        const t = TEMPLATES.find((x) => x.id === id);
        expect(t, id).toBeDefined();
        expect(t!.tier).toBe(Number(tier));
      }
    }
  });

  for (const t of TEMPLATES) {
    describe(t.name, () => {
      const m = rasterizeTemplate(t, ARENA_WIDTH, ARENA_HEIGHT);
      const cellAt = (x: number, y: number) => Math.floor(y / CELL) * m.cols + Math.floor(x / CELL);

      it('keeps the finish gate clear of the picture', () => {
        const f = t.finish ?? DEFAULT_FINISH;
        for (let dy = -GATE_HALF_DEPTH; dy <= GATE_HALF_DEPTH; dy += 2)
          for (let dx = -GATE_HALF_WIDTH; dx <= GATE_HALF_WIDTH; dx += 2) {
            const x = f.x + dx, y = f.y + dy;
            if (x < 0 || y < 0 || x >= ARENA_WIDTH || y >= ARENA_HEIGHT) continue;
            expect(m.target[cellAt(x, y)] || m.tolerance[cellAt(x, y)], t.id).toBeFalsy();
          }
      });

      it('keeps buckets, obstacles and spawn clear of the picture', () => {
        for (const p of [...t.stations, ...t.obstacles, t.spawn]) {
          for (let dy = -10; dy <= 10; dy += 2)
            for (let dx = -10; dx <= 10; dx += 2) {
              const x = p.x + dx, y = p.y + dy;
              if (x < 0 || y < 0 || x >= ARENA_WIDTH || y >= ARENA_HEIGHT) continue;
              expect(m.target[cellAt(x, y)] || m.tolerance[cellAt(x, y)], `${t.id} @${p.x},${p.y}`).toBeFalsy();
            }
        }
        for (const s of t.stations)
          for (const o of t.obstacles)
            expect(Math.hypot(s.x - o.x, s.y - o.y), `${t.id} bucket vs obstacle`).toBeGreaterThan(OBSTACLE_RADIUS[o.kind] + 16);
      });

      it('has an eraser station and a bucket for every colour', () => {
        expect(t.stations.some((s) => s.color === 'eraser')).toBe(true);
        for (const c of t.colors) expect(t.stations.some((s) => s.color === c), c).toBe(true);
      });

      it('is completable by the autopilot within its time limit', () => {
        const r = new Round(config({ template: t, timeLimit: t.timeLimit }));
        autopilot(r, t);
        const s = r.score();
        console.log(
          `${t.id.padEnd(15)} tier ${t.tier}  ${r.phase.padEnd(8)} ${(s.accuracy * 100).toFixed(1)}%  t=${r.elapsedSeconds.toFixed(1)}s / ${t.timeLimit}s`,
        );
        if (process.env.BOT_DUMP) dumpRound(r, `${process.env.BOT_DUMP}/bot-${t.id}.ppm`);
        expect(r.phase).toBe('finished');
        expect(r.qualified).toBe(true);
      });
    });
  }

  it('skiing to the finish gate with paint still ON still stops the clock (regression)', () => {
    for (const id of ['circle', 'heart', 'smiley', 'christmas-tree']) {
      const t = TEMPLATES.find((x) => x.id === id)!;
      const r = new Round(config({ template: t, timeLimit: t.timeLimit }));
      runBot(r, planRoute(t), 55, 8);
      touchUp(r, t);
      expect(r.gateOpen, id).toBe(true);
      runBot(r, [
        { points: [[r.skier.x, r.skier.y]], paint: true, speed: 80 },
        { points: [[r.finish.x, r.finish.y + 40], [r.finish.x, r.finish.y - 2]], paint: true, speed: 80 },
      ], 80, 8);
      expect(r.phase, id).toBe('finished');
      expect(r.finishAccuracy!, id).toBeLessThan(r.bestAccuracy); // the trail cost accuracy
    }
  });
});
