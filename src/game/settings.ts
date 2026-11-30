/** Live-tunable prototype settings, persisted in localStorage. */
import { DEFAULT_SCORE_PARAMS, type ScoreParams } from '../paint/scoring';
import { DEFAULT_SKI_PARAMS, type SkiParams } from '../ski/params';
import { DEFAULT_YETI, type YetiSettings } from './yeti';

export interface GameSettings {
  ski: SkiParams;
  score: ScoreParams;
  yeti: YetiSettings;
  /** Accuracy needed to finish a Speed Sketch round. */
  threshold: number;
  /** Brush width override (world px); 0 = use template value. */
  brushWidth: number;
  /** Round time limit override (s); 0 = use template value. */
  timeLimit: number;
}

export const DEFAULT_SETTINGS: GameSettings = {
  ski: { ...DEFAULT_SKI_PARAMS },
  score: { ...DEFAULT_SCORE_PARAMS },
  yeti: { ...DEFAULT_YETI },
  threshold: 0.9,
  brushWidth: 0,
  timeLimit: 0,
};

const KEY = 'skidoodle.settings.v1';

function safeStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadSettings(): GameSettings {
  const s = structuredClone(DEFAULT_SETTINGS);
  try {
    const raw = safeStorage()?.getItem(KEY);
    if (!raw) return s;
    const saved = JSON.parse(raw) as Partial<GameSettings>;
    Object.assign(s.ski, saved.ski ?? {});
    Object.assign(s.score, saved.score ?? {});
    Object.assign(s.yeti, saved.yeti ?? {});
    for (const k of ['threshold', 'brushWidth', 'timeLimit'] as const) {
      if (typeof saved[k] === 'number') s[k] = saved[k]!;
    }
  } catch {
    /* ignore corrupt settings */
  }
  return s;
}

export function saveSettings(s: GameSettings): void {
  try {
    safeStorage()?.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

export interface PersonalBest {
  time?: number;
  accuracy: number;
}

export function loadBest(templateId: string): PersonalBest | null {
  try {
    const raw = safeStorage()?.getItem(`skidoodle.best.${templateId}`);
    return raw ? (JSON.parse(raw) as PersonalBest) : null;
  } catch {
    return null;
  }
}

export function saveBest(templateId: string, best: PersonalBest): void {
  try {
    safeStorage()?.setItem(`skidoodle.best.${templateId}`, JSON.stringify(best));
  } catch {
    /* storage unavailable */
  }
}
