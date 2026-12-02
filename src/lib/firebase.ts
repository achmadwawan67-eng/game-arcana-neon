import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { GameId, GlobalLeaderboardEntry, HighScoresMap, PortalUser } from '../types/portal';

// --- Bagian Konfigurasi & Inisialisasi Firebase ---
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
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

// Validasi koneksi ke Firestore saat aplikasi berjalan
export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Silakan periksa konfigurasi Firebase Anda: client sedang offline.');
    }
  }
}

function sanitizeSafeId(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

// Sinkronisasi profil pengguna terverifikasi ke Firestore sesuai firebase-blueprint.json
export async function syncUserProfileToFirestore(user: PortalUser): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified || current.uid !== user.uid) {
    return;
  }

  const safeUid = sanitizeSafeId(current.uid);
  const path = `users/${safeUid}`;
  const userRef = doc(db, 'users', safeUid);

  try {
    const existingSnap = await getDoc(userRef);
    const displayName = (user.displayName || 'Pemain Arcade').trim().slice(0, 80) || 'Pemain Arcade';
    const email = (user.email || current.email || '').trim().slice(0, 160);
    const photoURL = user.photoURL ? user.photoURL.slice(0, 512) : undefined;

    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: safeUid,
        displayName,
        email,
        ...(photoURL ? { photoURL } : {}),
        authProvider: user.authProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        userRef,
        {
          uid: safeUid,
          displayName,
          email,
          ...(photoURL ? { photoURL } : {}),
          authProvider: user.authProvider,
          createdAt: existingSnap.data().createdAt,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserScoresFromFirestore(uid: string): Promise<Partial<HighScoresMap>> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified || current.uid !== uid) {
    return {};
  }

  const safeUid = sanitizeSafeId(uid);
  const path = `users/${safeUid}/scores`;

  try {
    const snap = await getDocs(collection(db, 'users', safeUid, 'scores'));
    const loaded: Partial<HighScoresMap> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const gameId = docSnap.id as GameId;
      if (['snake', 'memory', 'whack', 'tictactoe'].includes(gameId)) {
        loaded[gameId] = {
          highScore: typeof data.highScore === 'number' ? data.highScore : 0,
          gamesPlayed: typeof data.gamesPlayed === 'number' ? data.gamesPlayed : 1,
          updatedAt: Date.now(),
        };
      }
    });
    return loaded;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveGameScoreToFirestore(
  uid: string,
  displayName: string,
  photoURL: string | undefined,
  gameId: GameId,
  highScore: number,
  gamesPlayed: number
): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified || current.uid !== uid) {
    return;
  }

  const safeUid = sanitizeSafeId(uid);
  const boundedScore = Math.max(0, Math.min(1000000, Math.round(highScore)));
  const boundedGames = Math.max(1, Math.min(1000000, Math.round(gamesPlayed)));
  const safeName = (displayName || 'Pemain Arcade').trim().slice(0, 80) || 'Pemain Arcade';
  const safePhoto = photoURL ? photoURL.slice(0, 512) : undefined;
  const scorePath = `users/${safeUid}/scores/${gameId}`;

  try {
    const scoreRef = doc(db, 'users', safeUid, 'scores', gameId);
    await setDoc(scoreRef, {
      userId: safeUid,
      gameId,
      highScore: boundedScore,
      gamesPlayed: boundedGames,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, scorePath);
  }

  // Publikasikan ke Papan Peringkat Global Online (tanpa PII email)
  if (boundedScore > 0) {
    const entryId = `${safeUid}_${gameId}`;
    const lbPath = `leaderboard/${entryId}`;
    try {
      await setDoc(doc(db, 'leaderboard', entryId), {
        userId: safeUid,
        displayName: safeName,
        ...(safePhoto ? { photoURL: safePhoto } : {}),
        gameId,
        highScore: boundedScore,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, lbPath);
    }
  }
}

// Berlangganan pembaruan real-time Papan Peringkat Global Online
export function subscribeGlobalLeaderboard(
  onData: (entries: GlobalLeaderboardEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const current = auth.currentUser;
  if (!current) {
    onData([]);
    return () => {};
  }

  const lbPath = 'leaderboard';
  const q = query(
    collection(db, lbPath),
    where('highScore', '>=', 0),
    orderBy('highScore', 'desc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: GlobalLeaderboardEntry[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (['snake', 'memory', 'whack', 'tictactoe'].includes(data.gameId)) {
          items.push({
            id: docSnap.id,
            userId: String(data.userId || ''),
            displayName: String(data.displayName || 'Pemain'),
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
            gameId: data.gameId as GameId,
            highScore: typeof data.highScore === 'number' ? data.highScore : 0,
          });
        }
      });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, lbPath);
      }
    }
  );
}
