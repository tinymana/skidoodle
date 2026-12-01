/** Leaderboard stored in this browser only (fallback when no server is configured). */
import {
  type Board,
  type BoardEntry,
  type LeaderboardBackend,
  LeaderboardError,
  type LoginResult,
  type Profile,
  rankAccurate,
  rankFastest,
  type RunResult,
  type ShameEntry,
  type SubmitResult,
  validateProfile,
} from './leaderboard';

interface LocalPlayer {
  pinHash: number;
  yetiHits: number;
  rounds: number;
  finishes: number;
}

interface LocalData {
  players: Record<string, LocalPlayer>;
  /** bests[templateId][initials] */
  fast: Record<string, Record<string, BoardEntry>>;
  acc: Record<string, Record<string, BoardEntry>>;
}

const KEY = 'skidoodle.leaderboard.local.v1';

/** Not cryptographic — this backend is device-local by design. */
function hashPin(initials: string, pin: string): number {
  let h = 0x811c9dc5;
  for (const ch of `${initials}:${pin}:skidoodle`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export class LocalBackend implements LeaderboardBackend {
  readonly online = false;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {}

  private load(): LocalData {
    try {
      const raw = this.storage.getItem(KEY);
      if (raw) return JSON.parse(raw) as LocalData;
    } catch {
      /* fall through */
    }
    return { players: {}, fast: {}, acc: {} };
  }

  private save(d: LocalData): void {
    try {
      this.storage.setItem(KEY, JSON.stringify(d));
    } catch {
      /* storage unavailable */
    }
  }

  private auth(d: LocalData, initials: string, pin: string): LocalPlayer {
    validateProfile(initials, pin);
    const p = d.players[initials];
    if (!p || p.pinHash !== hashPin(initials, pin)) throw new LeaderboardError('wrong_pin', 'Wrong PIN');
    return p;
  }

  async login(initials: string, pin: string): Promise<LoginResult> {
    validateProfile(initials, pin);
    const d = this.load();
    if (!d.players[initials]) {
      d.players[initials] = { pinHash: hashPin(initials, pin), yetiHits: 0, rounds: 0, finishes: 0 };
      this.save(d);
      return { status: 'created', stats: { yetiHits: 0, rounds: 0, finishes: 0 } };
    }
    const p = this.auth(d, initials, pin);
    return { status: 'ok', stats: { yetiHits: p.yetiHits, rounds: p.rounds, finishes: p.finishes } };
  }

  async submitRun(profile: Profile, run: RunResult): Promise<SubmitResult> {
    const d = this.load();
    const p = this.auth(d, profile.initials, profile.pin);
    p.rounds++;
    p.yetiHits += run.yetiHits;
    let newFastBest = false;
    let newAccBest = false;
    if (run.finished && run.timeMs !== null) {
      p.finishes++;
      const entry: BoardEntry = { initials: profile.initials, timeMs: run.timeMs, accuracy: run.accuracy };
      const fast = (d.fast[run.templateId] ??= {});
      const acc = (d.acc[run.templateId] ??= {});
      const f = fast[profile.initials];
      if (!f || rankFastest([entry, f])[0] === entry) { fast[profile.initials] = entry; newFastBest = true; }
      const a = acc[profile.initials];
      if (!a || rankAccurate([entry, a])[0] === entry) { acc[profile.initials] = entry; newAccBest = true; }
    }
    this.save(d);
    const b = await this.board(run.templateId);
    const place = (list: BoardEntry[]) => {
      const i = list.findIndex((e) => e.initials === profile.initials);
      return i < 0 ? null : i + 1;
    };
    return { fastRank: place(b.fastest), accRank: place(b.accurate), newFastBest, newAccBest };
  }

  async board(templateId: string): Promise<Board> {
    const d = this.load();
    return {
      fastest: rankFastest(Object.values(d.fast[templateId] ?? {})),
      accurate: rankAccurate(Object.values(d.acc[templateId] ?? {})),
    };
  }

  async yetiShame(): Promise<ShameEntry[]> {
    const d = this.load();
    return Object.entries(d.players)
      .filter(([, p]) => p.yetiHits > 0)
      .map(([initials, p]) => ({ initials, yetiHits: p.yetiHits }))
      .sort((a, b) => b.yetiHits - a.yetiHits || a.initials.localeCompare(b.initials))
      .slice(0, 10);
  }
}
