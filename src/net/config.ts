/**
 * Online leaderboard configuration (Supabase project "tiny-mana-jams").
 * The publishable key is designed to be public: the browser can only call the
 * locked-down skidoodle_* database functions (see supabase/migrations/).
 * Override at build time with VITE_SUPABASE_URL / VITE_SUPABASE_KEY, or set both
 * to empty strings to fall back to the device-local leaderboard.
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://epvpekylasvxoipxyvku.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_TLoH_YF1GCoDR4ts-hPLnQ_N12xZ-YT';
