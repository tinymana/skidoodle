/**
 * Online leaderboard configuration. Leave empty to use the device-local
 * leaderboard. The Supabase "publishable"/anon key is designed to be public;
 * all access goes through locked-down database functions.
 * Values can also be supplied at build time via VITE_SUPABASE_URL / VITE_SUPABASE_KEY.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? '';
