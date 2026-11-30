/**
 * Paint accuracy scoring — deterministic, incremental, resolution independent.
 *
 *   correct  = target cells painted in the required colour
 *   stray    = painted cells outside the picture + tolerance band,
 *              plus target cells painted in the WRONG colour
 *   accuracy = correct / (required + strayWeight × stray)
 *
 * Painting the whole canvas gives correct = required but a huge stray count,
 * so accuracy collapses. Paint in the tolerance band is neutral, which forgives
 * slightly wobbly lines without rewarding scribbling.
 */
import type { TargetMasks } from '../templates/rasterize';

export interface ScoreParams {
  /** Penalty weight per stray cell, relative to one missed target cell. */
  strayWeight: number;
}

export const DEFAULT_SCORE_PARAMS: Readonly<ScoreParams> = Object.freeze({ strayWeight: 0.5 });

export interface ScoreSnapshot {
  accuracy: number;
  correct: number;
  required: number;
  stray: number;
  /** Fraction of the picture covered in the right colour. */
  coverage: number;
}

export class Scorer {
  correct = 0;
  stray = 0;

  constructor(
    readonly masks: TargetMasks,
    public params: ScoreParams = { ...DEFAULT_SCORE_PARAMS },
  ) {}

  /** Classify a single cell's colour: +1 correct, -1 stray, 0 neutral/empty. */
  private classify(cell: number, color: number): number {
    if (color === 0) return 0;
    const want = this.masks.target[cell];
    if (want) return want === color ? 1 : -1;
    return this.masks.tolerance[cell] ? 0 : -1;
  }

  /** Call whenever a grid cell changes colour. */
  onCellChange = (cell: number, oldColor: number, newColor: number): void => {
    const a = this.classify(cell, oldColor);
    if (a === 1) this.correct--;
    else if (a === -1) this.stray--;
    const b = this.classify(cell, newColor);
    if (b === 1) this.correct++;
    else if (b === -1) this.stray++;
  };

  /** Full recount from a grid (used by tests and server validation). */
  recount(cells: Uint8Array): void {
    this.correct = 0;
    this.stray = 0;
    for (let i = 0; i < cells.length; i++) this.onCellChange(i, 0, cells[i]);
  }

  snapshot(): ScoreSnapshot {
    const required = this.masks.requiredCount;
    const denom = required + this.params.strayWeight * this.stray;
    return {
      accuracy: denom > 0 ? this.correct / denom : 0,
      correct: this.correct,
      required,
      stray: this.stray,
      coverage: required > 0 ? this.correct / required : 0,
    };
  }
}
