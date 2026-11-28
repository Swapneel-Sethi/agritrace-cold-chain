import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let supabase: SupabaseClient | null = null;

/**
 * Returns the Supabase client, or null if env vars aren't configured.
 * When null, the app falls back to localStorage (single-device demo mode).
 */
export function getSupabase(): SupabaseClient | null {
  if (supabase) return supabase;
  if (!supabaseUrl || !supabaseAnonKey) return null;
  supabase = createClient(supabaseUrl, supabaseAnonKey);
  return supabase;
}

export function hasSupabase(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}
