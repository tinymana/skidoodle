import { SUPABASE_KEY, SUPABASE_URL } from './config';
import type { LeaderboardBackend } from './leaderboard';
import { LocalBackend } from './localBackend';
import { SupabaseBackend } from './supabaseBackend';

let backend: LeaderboardBackend | null = null;

/** The active leaderboard: online when configured, otherwise this device only. */
export function leaderboard(): LeaderboardBackend {
  // ?lb=local forces the device-local board (used by automated tests; never pollutes the live board).
  const forceLocal = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lb') === 'local';
  backend ??= SUPABASE_URL && SUPABASE_KEY && !forceLocal ? new SupabaseBackend(SUPABASE_URL, SUPABASE_KEY) : new LocalBackend();
  return backend;
}
