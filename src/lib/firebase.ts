import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { SearchHistoryEntry, SearchMode } from '../types/search';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `vx-${Date.now().toString(36)}`;
}

const pendingProfileEnsures = new Map<string, Promise<void>>();

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email) return;

  const existingPromise = pendingProfileEnsures.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async () => {
    const userPath = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const displayName = (
      user.displayName ||
      user.email?.split('@')[0] ||
      'VoloX Member'
    ).slice(0, 80);
    const email = (user.email || '').slice(0, 160);
    const photoURL = (user.photoURL || '').slice(0, 512);

    let exists = false;
    try {
      const serverSnap = await getDocFromServer(ref);
      exists = serverSnap.exists();
    } catch (readErr) {
      const msg = readErr instanceof Error ? readErr.message : String(readErr);
      if (msg.includes('offline') || msg.includes('unavailable')) {
        try {
          const cachedSnap = await getDoc(ref);
          exists = cachedSnap.exists();
        } catch (fallbackErr) {
          handleFirestoreError(fallbackErr, OperationType.GET, userPath);
        }
      } else {
        handleFirestoreError(readErr, OperationType.GET, userPath);
      }
    }

    if (!exists) {
      try {
        await setDoc(ref, {
          uid: user.uid,
          displayName,
          email,
          ...(photoURL ? { photoURL } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (createErr) {
        // Handle rare cross-tab creation race between getDoc and setDoc
        try {
          const recheck = await getDocFromServer(ref);
          if (recheck.exists()) {
            exists = true;
          } else {
            handleFirestoreError(createErr, OperationType.CREATE, userPath);
          }
        } catch {
          handleFirestoreError(createErr, OperationType.CREATE, userPath);
        }
      }
    }

    try {
      await updateDoc(ref, {
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (updateErr) {
      handleFirestoreError(updateErr, OperationType.UPDATE, userPath);
    }
  })().finally(() => {
    pendingProfileEnsures.delete(user.uid);
  });

  pendingProfileEnsures.set(user.uid, run);
  return run;
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function signOutFirebaseUser(): Promise<void> {
  await signOut(auth);
}

const VALID_MODES = new Set<SearchMode>([
  'all',
  'web',
  'images',
  'videos',
  'news',
  'deep',
]);

export async function loadCloudSearchHistory(
  uid: string
): Promise<SearchHistoryEntry[]> {
  if (!uid) return [];
  const searchesPath = `users/${uid}/searches`;
  try {
    const q = query(
      collection(db, 'users', uid, 'searches'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const entries: SearchHistoryEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data?.query === 'string' && typeof data?.timestamp === 'number') {
        const mode: SearchMode = VALID_MODES.has(data.mode as SearchMode)
          ? (data.mode as SearchMode)
          : 'all';
        entries.push({
          id: typeof data.id === 'string' ? data.id : docSnap.id,
          query: data.query,
          mode,
          timestamp: data.timestamp,
          sourceCount:
            typeof data.sourceCount === 'number' ? data.sourceCount : 0,
          preview: typeof data.preview === 'string' ? data.preview : '',
        });
      }
    });
    entries.sort((a, b) => b.timestamp - a.timestamp);
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, searchesPath);
  }
}

export async function saveCloudSearchRecord(
  uid: string,
  entry: SearchHistoryEntry
): Promise<void> {
  if (!uid || !entry.query.trim()) return;
  const safeId = sanitizeDocId(entry.id);
  const recordPath = `users/${uid}/searches/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'searches', safeId), {
      id: safeId,
      ownerId: uid,
      query: entry.query.trim().slice(0, 500),
      mode: VALID_MODES.has(entry.mode) ? entry.mode : 'all',
      sourceCount: Math.max(0, Math.min(200, Math.round(entry.sourceCount || 0))),
      preview: (entry.preview || '').slice(0, 300),
      timestamp: entry.timestamp || Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, recordPath);
  }
}

export async function deleteCloudSearchRecord(
  uid: string,
  entryId: string
): Promise<void> {
  if (!uid || !entryId) return;
  const safeId = sanitizeDocId(entryId);
  const recordPath = `users/${uid}/searches/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'searches', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, recordPath);
  }
}

export async function clearCloudSearchHistory(uid: string): Promise<void> {
  if (!uid) return;
  const searchesPath = `users/${uid}/searches`;
  try {
    const q = query(
      collection(db, 'users', uid, 'searches'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, searchesPath);
  }
}
