import { BatchPassport } from './cryptoChain';
import {
  getFirestoreDb,
  saveLotToFirestore,
  loadLotsFromFirestore,
  loadLotFromFirestore,
} from './firebase';

const LOCAL_KEY = 'agritrace.batches.v1';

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
 * Load every lot. Tries Firestore first (shared across devices), falls back
 * to localStorage (single-device demo mode).
 */
export async function loadBatches(): Promise<BatchPassport[]> {
  const lots = await loadLotsFromFirestore();
  if (lots.length > 0) {
    return lots as BatchPassport[];
  }
  return loadLocal();
}

/**
 * Persist the full lot list. Writes each lot to Firestore (shared) and
 * localStorage (fallback) so the lot survives a page refresh even without
 * Firebase configured.
 */
export async function saveBatches(batches: BatchPassport[]): Promise<void> {
  for (const batch of batches) {
    await saveLotToFirestore(batch);
  }
  saveLocal(batches);
}

/**
 * Persist a single lot (used on every append so the QR always resolves).
 */
export async function saveBatch(passport: BatchPassport): Promise<void> {
  await saveLotToFirestore(passport);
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
  const lot = await loadLotFromFirestore(batchId);
  if (lot) return lot as BatchPassport;
  const all = loadLocal();
  return all.find((b) => b.batchId === batchId) ?? null;
}
