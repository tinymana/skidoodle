import { Btn } from '../src/engine/input';
import { DEFAULT_SCORE_PARAMS } from '../src/paint/scoring';
import { DEFAULT_SKI_PARAMS } from '../src/ski/params';
import type { RoundConfig } from '../src/game/round';
import type { PictureTemplate } from '../src/templates/types';
import smiley from '../src/templates/data/smiley.json';
import { DEFAULT_YETI } from '../src/game/yeti';

export const SMILEY = smiley as PictureTemplate;

export function config(overrides: Partial<RoundConfig> = {}): RoundConfig {
  return {
    template: SMILEY,
    ski: { ...DEFAULT_SKI_PARAMS },
    score: { ...DEFAULT_SCORE_PARAMS },
    threshold: 0.9,
    timeLimit: 60,
    countdown: 1.8,
    freeColorCycle: true,
    seed: 1,
    // Yetis off by default so physics/painting tests are isolated; yeti tests opt in.
    yeti: { ...DEFAULT_YETI, crossings: 0 },
    ...overrides,
  };
}

export const DIRS = {
  E: Btn.Right,
  SE: Btn.Down | Btn.Right,
  S: Btn.Down,
  SW: Btn.Down | Btn.Left,
  W: Btn.Left,
  NW: Btn.Up | Btn.Left,
  N: Btn.Up,
  NE: Btn.Up | Btn.Right,
};

/** FNV-1a hash of a byte array (for determinism checks). */
export function hashBytes(a: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < a.length; i++) {
    h ^= a[i];
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
