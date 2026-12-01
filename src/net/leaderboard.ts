/**
 * Leaderboard + arcade-style player profiles (3 initials + 6-digit PIN).
 *
 * Two interchangeable backends:
 *  - SupabaseBackend: shared online leaderboard (when configured, see config.ts)
 *  - LocalBackend:    same features stored in this browser only (fallback/offline)
 *
 * Boards: per picture, the top 3 FASTEST and top 3 MOST ACCURATE players
 * (best run per player; only runs that crossed the finish gate count), plus the
 * all-time Yeti Hall of Shame.
 */

export interface Profile {
  initials: string;
  pin: string;
}

export interface PlayerStats {
  yetiHits: number;
  rounds: number;
  finishes: number;
}

export interface LoginResult {
  status: 'created' | 'ok';
  stats: PlayerStats;
}

export interface RunResult {
  templateId: string;
  finished: boolean;
  /** Finish time in ms (only for finished runs). */
  timeMs: number | null;
  accuracy: number;
  yetiHits: number;
  seed: number;
}

export interface SubmitResult {
  /** Player's place (1–3) on the picture's boards after this run, or null. */
  fastRank: number | null;
  accRank: number | null;
  newFastBest: boolean;
  newAccBest: boolean;
}

export interface BoardEntry {
  initials: string;
  timeMs: number;
  accuracy: number;
}

export interface Board {
  fastest: BoardEntry[];
  accurate: BoardEntry[];
}

export interface ShameEntry {
  initials: string;
  yetiHits: number;
}

export type LeaderboardErrorCode = 'wrong_pin' | 'locked' | 'invalid' | 'too_fast' | 'network';

export class LeaderboardError extends Error {
  constructor(readonly code: LeaderboardErrorCode, message?: string) {
    super(message ?? code);
  }
}

export interface LeaderboardBackend {
  /** True when results are shared online. */
  readonly online: boolean;
  login(initials: string, pin: string): Promise<LoginResult>;
  submitRun(profile: Profile, run: RunResult): Promise<SubmitResult>;
  board(templateId: string): Promise<Board>;
  yetiShame(): Promise<ShameEntry[]>;
}

export const INITIALS_RE = /^[A-Z]{3}$/;
export const PIN_RE = /^\d{6}$/;

export function validateProfile(initials: string, pin: string): void {
  if (!INITIALS_RE.test(initials)) throw new LeaderboardError('invalid', 'Initials must be 3 letters');
  if (!PIN_RE.test(pin)) throw new LeaderboardError('invalid', 'PIN must be 6 digits');
}

/** Board ordering, shared by both backends (mirrors the SQL). */
export function rankFastest(entries: BoardEntry[]): BoardEntry[] {
  return [...entries].sort((a, b) => a.timeMs - b.timeMs || b.accuracy - a.accuracy).slice(0, 3);
}
export function rankAccurate(entries: BoardEntry[]): BoardEntry[] {
  return [...entries].sort((a, b) => b.accuracy - a.accuracy || a.timeMs - b.timeMs).slice(0, 3);
}

// --- Saved profile (this device) -------------------------------------------

const PROFILE_KEY = 'skidoodle.profile.v1';

export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Profile;
    return INITIALS_RE.test(p.initials) && PIN_RE.test(p.pin) ? p : null;
  } catch {
    return null;
  }
}

export function saveProfile(p: Profile | null): void {
  try {
    if (p) localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    else localStorage.removeItem(PROFILE_KEY);
  } catch {
    /* storage unavailable */
  }
}
