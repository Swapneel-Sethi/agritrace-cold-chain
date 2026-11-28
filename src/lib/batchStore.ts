import { BatchPassport } from './cryptoChain';
import { getSupabase } from './supabase';

const LOCAL_KEY = 'agritrace.batches.v1';
const TABLE = 'lots';

function loadLocal(): BatchPassport[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as BatchPassport[]) : [];
  } catch {
    return [];
  }
}

function saveLocal(batches: BatchPassport[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(batches));
  } catch {
    /* storage full or blocked */
  }
}

/**
 * Load every lot. Tries Supabase first (shared across devices), falls back
 * to localStorage (single-device demo mode).
 */
export async function loadBatches(): Promise<BatchPassport[]> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from(TABLE)
        .select('passport, created_at')
        .order('created_at', { ascending: false });
      if (!error && data) {
        return (data as Array<{ passport: BatchPassport }>).map((d) => d.passport);
      }
    } catch {
      /* fall through to localStorage */
    }
  }
  return loadLocal();
}

/**
 * Persist the full lot list. Writes to Supabase (shared) and localStorage
 * (fallback) so the lot survives a page refresh even without Supabase.
 */
export async function saveBatches(batches: BatchPassport[]): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    try {
      await sb.from(TABLE).upsert(
        batches.map((b) => ({
          batch_id: b.batchId,
          passport: b,
          created_at: b.createdAt,
        }))
      );
    } catch {
      /* fall through to localStorage */
    }
  }
  saveLocal(batches);
}

/**
 * Persist a single lot (used on every append so the QR always resolves).
 */
export async function saveBatch(passport: BatchPassport): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    try {
      await sb.from(TABLE).upsert({
        batch_id: passport.batchId,
        passport,
        created_at: passport.createdAt,
      });
    } catch {
      /* fall through to localStorage */
    }
  }
  // Always keep localStorage in sync so a refresh never loses the lot.
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    const existing = raw ? (JSON.parse(raw) as BatchPassport[]) : [];
    const next = [passport, ...existing.filter((b) => b.batchId !== passport.batchId)];
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

/**
 * Load a single lot by ID (used by the QR passport page).
 */
export async function loadBatch(batchId: string): Promise<BatchPassport | null> {
  const sb = getSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from(TABLE)
        .select('passport')
        .eq('batch_id', batchId)
        .single();
      if (!error && data) {
        return (data as { passport: BatchPassport }).passport;
      }
    } catch {
      /* fall through to localStorage */
    }
  }
  const all = loadLocal();
  return all.find((b) => b.batchId === batchId) ?? null;
}
