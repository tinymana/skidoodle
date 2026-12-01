/**
 * Shared online leaderboard on Supabase. Talks only to SECURITY DEFINER
 * Postgres functions via PostgREST RPC (tables are not directly readable or
 * writable from the browser). See supabase/migrations/.
 */
import {
  type Board,
  type LeaderboardBackend,
  LeaderboardError,
  type LeaderboardErrorCode,
  type LoginResult,
  type Profile,
  type RunResult,
  type ShameEntry,
  type SubmitResult,
  validateProfile,
} from './leaderboard';

const KNOWN: LeaderboardErrorCode[] = ['wrong_pin', 'locked', 'invalid', 'too_fast'];

export class SupabaseBackend implements LeaderboardBackend {
  readonly online = true;

  constructor(
    private readonly url: string,
    private readonly key: string,
  ) {}

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.url}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: {
          apikey: this.key,
          // Legacy JWT anon keys also go in Authorization; new sb_publishable_ keys must not.
          ...(this.key.startsWith('eyJ') ? { Authorization: `Bearer ${this.key}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(args),
      });
    } catch {
      throw new LeaderboardError('network', 'Could not reach the leaderboard');
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = String((body as { message?: string } | null)?.message ?? '');
      // 4xx = the server understood and refused (bad input / rule broken), not "offline".
      const code = KNOWN.find((k) => msg.includes(k)) ?? (res.status >= 400 && res.status < 500 ? 'invalid' : 'network');
      throw new LeaderboardError(code, msg || res.statusText);
    }
    const err = (body as { error?: string } | null)?.error;
    if (err) throw new LeaderboardError(KNOWN.find((k) => k === err) ?? 'network', err);
    return body as T;
  }

  async login(initials: string, pin: string): Promise<LoginResult> {
    validateProfile(initials, pin);
    const r = await this.rpc<{ status: 'created' | 'ok'; yeti_hits: number; rounds: number; finishes: number }>(
      'skidoodle_login',
      { p_initials: initials, p_pin: pin },
    );
    return { status: r.status, stats: { yetiHits: r.yeti_hits, rounds: r.rounds, finishes: r.finishes } };
  }

  async submitRun(profile: Profile, run: RunResult): Promise<SubmitResult> {
    const r = await this.rpc<{ fast_rank: number | null; acc_rank: number | null; new_fast_best: boolean; new_acc_best: boolean }>(
      'skidoodle_submit_run',
      {
        p_initials: profile.initials,
        p_pin: profile.pin,
        p_template: run.templateId,
        p_finished: run.finished,
        p_time_ms: run.timeMs,
        p_accuracy: run.accuracy,
        p_yeti_hits: run.yetiHits,
        p_seed: run.seed,
      },
    );
    return { fastRank: r.fast_rank, accRank: r.acc_rank, newFastBest: r.new_fast_best, newAccBest: r.new_acc_best };
  }

  async board(templateId: string): Promise<Board> {
    const r = await this.rpc<{ fastest: Array<{ initials: string; time_ms: number; accuracy: number }> | null; accurate: Array<{ initials: string; time_ms: number; accuracy: number }> | null }>(
      'skidoodle_leaderboard',
      { p_template: templateId },
    );
    const map = (l: typeof r.fastest) => (l ?? []).map((e) => ({ initials: e.initials, timeMs: e.time_ms, accuracy: e.accuracy }));
    return { fastest: map(r.fastest), accurate: map(r.accurate) };
  }

  async yetiShame(): Promise<ShameEntry[]> {
    const r = await this.rpc<Array<{ initials: string; yeti_hits: number }> | null>('skidoodle_yeti_shame', {});
    return (r ?? []).map((e) => ({ initials: e.initials, yetiHits: e.yeti_hits }));
  }
}
