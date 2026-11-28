import { initializeApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  Firestore,
  collection,
  addDoc,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

let app: FirebaseApp | null = null;
let db: Firestore | null = null;

/**
 * Returns the Firestore client, or null if env vars aren't configured.
 * When null, the app falls back to localStorage (single-device demo mode).
 */
export function getFirestoreDb(): Firestore | null {
  if (db) return db;
  if (
    !firebaseConfig.apiKey ||
    !firebaseConfig.projectId ||
    !firebaseConfig.appId
  ) {
    return null;
  }
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  return db;
}

export function hasFirebase(): boolean {
  return Boolean(
    firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
  );
}

const LOTS_COLLECTION = 'lots';

/**
 * Save a single lot passport to Firestore (keyed by batchId).
 */
export async function saveLotToFirestore(passport: {
  batchId: string;
  createdAt: string;
  [key: string]: any;
}): Promise<void> {
  const firestore = getFirestoreDb();
  if (!firestore) return;
  await setDoc(doc(firestore, LOTS_COLLECTION, passport.batchId), passport);
}

/**
 * Load all lot passports from Firestore, newest first.
 */
export async function loadLotsFromFirestore(): Promise<any[]> {
  const firestore = getFirestoreDb();
  if (!firestore) return [];
  const q = query(
    collection(firestore, LOTS_COLLECTION),
    orderBy('createdAt', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => d.data());
}

/**
 * Load a single lot passport from Firestore by batchId.
 */
export async function loadLotFromFirestore(
  batchId: string
): Promise<any | null> {
  const firestore = getFirestoreDb();
  if (!firestore) return null;
  const snap = await getDoc(doc(firestore, LOTS_COLLECTION, batchId));
  if (!snap.exists()) return null;
  return snap.data();
}
