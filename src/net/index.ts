import { SUPABASE_KEY, SUPABASE_URL } from './config';
import type { LeaderboardBackend } from './leaderboard';
import { LocalBackend } from './localBackend';
import { SupabaseBackend } from './supabaseBackend';

let backend: LeaderboardBackend | null = null;

/** The active leaderboard: online when configured, otherwise this device only. */
export function leaderboard(): LeaderboardBackend {
  backend ??= SUPABASE_URL && SUPABASE_KEY ? new SupabaseBackend(SUPABASE_URL, SUPABASE_KEY) : new LocalBackend();
  return backend;
}
