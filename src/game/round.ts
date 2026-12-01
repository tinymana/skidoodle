/**
 * A single Speed Sketch round, as a pure deterministic simulation.
 * Given the same template, params and input log it always produces the same
 * painting, score and finish tick — the basis for replays and, later,
 * server-validated competitive results.
 */
import { Btn, type InputFrame } from '../engine/input';
import { TICK_RATE } from '../engine/loop';
import { PI } from '../engine/dmath';
import { CELL, PaintGrid } from '../paint/grid';
import { colorIndex } from '../paint/palette';
import { Scorer, type ScoreParams, type ScoreSnapshot } from '../paint/scoring';
import type { Arena, Mover } from '../ski/collision';
import type { SkiParams } from '../ski/params';
import { createSkier, skisOnSnow, type SkierState, stepSkier } from '../ski/physics';
import { rasterizeTemplate, type TargetMasks } from '../templates/rasterize';
import type { PictureTemplate } from '../templates/types';
import { ARENA_HEIGHT, ARENA_WIDTH } from './constants';
import { planYetis, stepYetis, type Yeti, YETI_RADIUS, type YetiEvent, type YetiSettings } from './yeti';

export type RoundPhase = 'countdown' | 'playing' | 'finished' | 'timeup';

export interface RoundConfig {
  template: PictureTemplate;
  ski: SkiParams;
  score: ScoreParams;
  /** Accuracy needed to finish (0–1). */
  threshold: number;
  /** Round length in seconds (defaults to template suggestion). */
  timeLimit: number;
  /** Total length of the 3-2-1 countdown in seconds (three equal beats). */
  countdown: number;
  /** Practice mode allows free colour cycling (Q). */
  freeColorCycle: boolean;
  /** Brush width override (world px); defaults to template. */
  brushWidth?: number;
  /** Round seed: drives yeti timing/paths. Same seed = identical round for everyone. */
  seed: number;
  yeti: YetiSettings;
}

export type RoundEvent =
  | 'countdownBeep' | 'go' | 'finish' | 'timeup' | 'paintOn' | 'paintOff' | 'color'
  | 'station' | YetiEvent | 'yetiHit';

/** How close (px) the skier's feet must come to a bucket to pick up its colour. */
export const STATION_RADIUS = 9;
/** Colour value meaning "eraser" (stamping it clears paint). */
export const ERASER = 0;

export class Round {
  readonly arena: Arena;
  readonly yetis: Yeti[];
  private readonly movers: Mover[] = [];
  /** Times the skier was bowled over by a yeti. */
  yetiHits = 0;
  readonly masks: TargetMasks;
  readonly grid: PaintGrid;
  readonly scorer: Scorer;
  readonly skier: SkierState;
  phase: RoundPhase = 'countdown';
  /** Ticks since the round object was created (includes countdown). */
  tick = 0;
  /** Ticks of actual play (timer). */
  playTicks = 0;
  /** Paint starts OFF: players choose where their first stroke begins (press E). */
  paintOn = false;
  /** Current brush: colour index 1..8, or ERASER (0). */
  color: number;
  finishTick: number | null = null;
  bestAccuracy = 0;
  readonly inputLog: InputFrame[] = [];
  events: RoundEvent[] = [];
  private prevX: number;
  private prevY: number;
  private readonly countdownTicks: number;
  private readonly limitTicks: number;

  constructor(readonly config: RoundConfig) {
    const t = config.template;
    this.arena = { width: ARENA_WIDTH, height: ARENA_HEIGHT, obstacles: t.obstacles, movers: this.movers };
    this.masks = rasterizeTemplate(t, ARENA_WIDTH, ARENA_HEIGHT);
    this.grid = new PaintGrid(ARENA_WIDTH, ARENA_HEIGHT);
    this.scorer = new Scorer(this.masks, config.score);
    this.grid.onChange(this.scorer.onCellChange);
    this.skier = createSkier(t.spawn.x, t.spawn.y, (t.spawn.headingDeg / 180) * PI);
    this.prevX = this.skier.x;
    this.prevY = this.skier.y;
    this.color = colorIndex(t.colors[0]);
    this.countdownTicks = Math.round(config.countdown * TICK_RATE);
    this.limitTicks = Math.round(config.timeLimit * TICK_RATE);
    const focus = pictureCentre(this.masks);
    this.yetis = planYetis(config.seed, config.yeti, config.timeLimit, ARENA_WIDTH, ARENA_HEIGHT, focus.x, focus.y);
  }

  get brushRadius(): number {
    return (this.config.brushWidth ?? this.config.template.brushWidth) / 2;
  }

  get countdownRemaining(): number {
    return Math.max(0, this.countdownTicks - this.tick) / TICK_RATE;
  }

  /** The number to show during the countdown: 3, 2, 1. */
  get countdownNumber(): number {
    return beatOf(this.countdownTicks - this.tick, this.countdownTicks);
  }

  get elapsedSeconds(): number {
    return this.playTicks / TICK_RATE;
  }

  get remainingSeconds(): number {
    return Math.max(0, this.limitTicks - this.playTicks) / TICK_RATE;
  }

  score(): ScoreSnapshot {
    return this.scorer.snapshot();
  }

  step(input: InputFrame): void {
    this.events = [];
    if (this.phase === 'finished' || this.phase === 'timeup') return;

    if (this.phase === 'countdown') {
      const before = this.countdownTicks - this.tick;
      this.tick++;
      const after = this.countdownTicks - this.tick;
      if (before > 0 && after > 0 && beatOf(before, this.countdownTicks) !== beatOf(after, this.countdownTicks)) {
        this.events.push('countdownBeep');
      }
      if (this.tick === 1) this.events.push('countdownBeep');
      if (after <= 0) {
        this.phase = 'playing';
        this.events.push('go');
      }
      return;
    }

    this.inputLog.push(input);
    this.tick++;
    this.playTicks++;

    if (input & Btn.TogglePaint) {
      this.paintOn = !this.paintOn;
      this.events.push(this.paintOn ? 'paintOn' : 'paintOff');
    }
    if (input & Btn.CycleColor && this.config.freeColorCycle) {
      // Practice: cycle through the picture's colours.
      const list = this.config.template.colors.map(colorIndex);
      const i = list.indexOf(this.color);
      this.color = list[(i + 1) % list.length];
      this.events.push('color');
    }

    this.events.push(...stepYetis(this.yetis, this.playTicks, this.config.yeti.speed));
    this.movers.length = 0;
    for (const y of this.yetis) if (y.phase === 'walking') this.movers.push({ x: y.x, y: y.y, radius: YETI_RADIUS });

    const s = this.skier;
    stepSkier(s, input, this.config.ski, this.arena);
    if (s.events.includes('hitMover')) {
      this.yetiHits++;
      this.events.push('yetiHit');
    }
    // Paint buckets / eraser: ski through one (on the ground) to switch instantly.
    if (skisOnSnow(s)) {
      for (const st of this.config.template.stations) {
        const dx = s.x - st.x;
        const dy = s.y - st.y;
        if (dx * dx + dy * dy > STATION_RADIUS * STATION_RADIUS) continue;
        const c = st.color === 'eraser' ? ERASER : colorIndex(st.color);
        if (c !== this.color) {
          this.color = c;
          this.events.push('station');
        }
      }
    }
    if (this.paintOn && skisOnSnow(s)) {
      this.grid.stampSegment(this.prevX, this.prevY, s.x, s.y, this.brushRadius, this.color);
    }
    this.prevX = s.x;
    this.prevY = s.y;

    const acc = this.scorer.snapshot().accuracy;
    if (acc > this.bestAccuracy) this.bestAccuracy = acc;
    if (acc >= this.config.threshold) {
      this.phase = 'finished';
      this.finishTick = this.playTicks;
      this.events.push('finish');
    } else if (this.playTicks >= this.limitTicks) {
      this.phase = 'timeup';
      this.events.push('timeup');
    }
  }
}

/** Replays an input log into a fresh round (for verification and tests). */
export function replayRound(config: RoundConfig, log: readonly InputFrame[]): Round {
  const r = new Round(config);
  while (r.phase === 'countdown') r.step(0);
  for (const f of log) {
    if (r.phase !== 'playing') break;
    r.step(f);
  }
  return r;
}

/** Centre of the picture's bounding box (where yetis aim). */
function pictureCentre(m: TargetMasks): { x: number; y: number } {
  let x0 = m.cols, x1 = 0, y0 = m.rows, y1 = 0;
  for (let r = 0; r < m.rows; r++) {
    for (let c = 0; c < m.cols; c++) {
      if (!m.target[r * m.cols + c]) continue;
      if (c < x0) x0 = c;
      if (c > x1) x1 = c;
      if (r < y0) y0 = r;
      if (r > y1) y1 = r;
    }
  }
  if (x1 < x0) return { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
  return { x: ((x0 + x1 + 1) / 2) * CELL, y: ((y0 + y1 + 1) / 2) * CELL };
}

const COUNTDOWN_BEATS = 3;

/** Which countdown beat (3, 2, 1) a number of remaining ticks falls in. */
function beatOf(remainingTicks: number, totalTicks: number): number {
  if (remainingTicks <= 0) return 0;
  return Math.ceil((remainingTicks * COUNTDOWN_BEATS) / totalTicks);
}
