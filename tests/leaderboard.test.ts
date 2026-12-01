import { describe, expect, it } from 'vitest';
import { LeaderboardError } from '../src/net/leaderboard';
import { LocalBackend } from '../src/net/localBackend';

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

const run = (templateId: string, timeMs: number | null, accuracy: number, yetiHits = 0) => ({
  templateId, finished: timeMs !== null, timeMs, accuracy, yetiHits, seed: 1,
});

describe('local leaderboard', () => {
  it('claims new initials, then requires the same PIN', async () => {
    const lb = new LocalBackend(memStorage());
    expect((await lb.login('ABC', '123456')).status).toBe('created');
    expect((await lb.login('ABC', '123456')).status).toBe('ok');
    await expect(lb.login('ABC', '654321')).rejects.toMatchObject({ code: 'wrong_pin' });
  });

  it('rejects malformed initials and PINs', async () => {
    const lb = new LocalBackend(memStorage());
    for (const [i, p] of [['AB', '123456'], ['abc', '123456'], ['AB1', '123456'], ['ABC', '12345'], ['ABC', '12345a']]) {
      await expect(lb.login(i, p)).rejects.toBeInstanceOf(LeaderboardError);
    }
  });

  it('keeps the top 3 fastest and top 3 most accurate (best run per player, finished runs only)', async () => {
    const lb = new LocalBackend(memStorage());
    const players: Array<[string, number, number]> = [
      ['AAA', 30000, 0.93], ['BBB', 28000, 0.97], ['CCC', 40000, 0.99], ['DDD', 22000, 0.9], ['EEE', 50000, 0.92],
    ];
    for (const [ini, ms, acc] of players) {
      await lb.login(ini, '111111');
      await lb.submitRun({ initials: ini, pin: '111111' }, run('heart', ms, acc));
    }
    // AAA improves their time; an unfinished run never counts.
    const r = await lb.submitRun({ initials: 'AAA', pin: '111111' }, run('heart', 25000, 0.91));
    expect(r).toEqual({ fastRank: 2, accRank: 3, newFastBest: true, newAccBest: false });
    await lb.login('FFF', '222222');
    await lb.submitRun({ initials: 'FFF', pin: '222222' }, run('heart', null, 1));

    const b = await lb.board('heart');
    expect(b.fastest.map((e) => e.initials)).toEqual(['DDD', 'AAA', 'BBB']);
    expect(b.accurate.map((e) => e.initials)).toEqual(['CCC', 'BBB', 'AAA']);
    expect((await lb.board('star')).fastest).toEqual([]);
  });

  it('tallies the Yeti Hall of Shame across every run (finished or not)', async () => {
    const lb = new LocalBackend(memStorage());
    await lb.login('YYY', '000000');
    await lb.login('ZZZ', '000000');
    await lb.submitRun({ initials: 'YYY', pin: '000000' }, run('heart', null, 0.2, 3));
    await lb.submitRun({ initials: 'YYY', pin: '000000' }, run('star', 30000, 0.95, 2));
    await lb.submitRun({ initials: 'ZZZ', pin: '000000' }, run('star', null, 0.4, 1));
    expect(await lb.yetiShame()).toEqual([
      { initials: 'YYY', yetiHits: 5 },
      { initials: 'ZZZ', yetiHits: 1 },
    ]);
  });

  it('refuses to submit with the wrong PIN', async () => {
    const lb = new LocalBackend(memStorage());
    await lb.login('ABC', '123456');
    await expect(lb.submitRun({ initials: 'ABC', pin: '000000' }, run('heart', 20000, 1))).rejects.toMatchObject({ code: 'wrong_pin' });
  });
});
