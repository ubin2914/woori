// Public values only. The publishable (anon) key is meant to ship in the browser;
// every table is protected by row level security. Never put the secret key here.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? '';
export const DEMO = !SUPABASE_URL || !SUPABASE_KEY;
