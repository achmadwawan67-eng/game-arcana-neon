import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  auth,
  fetchUserScoresFromFirestore,
  googleProvider,
  saveGameScoreToFirestore,
  syncUserProfileToFirestore,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  fetchUserScoresFromSupabase,
  isSupabaseConfigured,
  saveGameScoreToSupabase,
  supabase,
  syncSupabaseProfile,
} from '../lib/supabase';
import type { GameId, HighScoresMap, PortalUser } from '../types/portal';

// --- Bagian Autentikasi & Penyimpanan Skor Tertinggi (Supabase & Firebase/Lokal) ---

const LOCAL_USERS_KEY = 'sakuarcade_local_users';
const LOCAL_SESSION_KEY = 'sakuarcade_active_local_user';
const SCORES_STORAGE_PREFIX = 'sakuarcade_scores_';

interface StoredLocalAccount {
  uid: string;
  displayName: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

const DEFAULT_SCORES: HighScoresMap = {
  snake: { highScore: 0, gamesPlayed: 0, updatedAt: 0 },
  memory: { highScore: 0, gamesPlayed: 0, updatedAt: 0 },
  whack: { highScore: 0, gamesPlayed: 0, updatedAt: 0 },
  tictactoe: { highScore: 0, gamesPlayed: 0, updatedAt: 0 },
};

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return `h_${(hash >>> 0).toString(16)}`;
}

function loadLocalScores(scopeKey: string): HighScoresMap {
  try {
    const raw = localStorage.getItem(`${SCORES_STORAGE_PREFIX}${scopeKey}`);
    if (!raw) return { ...DEFAULT_SCORES };
    const parsed = JSON.parse(raw) as Partial<HighScoresMap>;
    return {
      snake: parsed.snake ?? { ...DEFAULT_SCORES.snake },
      memory: parsed.memory ?? { ...DEFAULT_SCORES.memory },
      whack: parsed.whack ?? { ...DEFAULT_SCORES.whack },
      tictactoe: parsed.tictactoe ?? { ...DEFAULT_SCORES.tictactoe },
    };
  } catch {
    return { ...DEFAULT_SCORES };
  }
}

function saveLocalScores(scopeKey: string, scores: HighScoresMap): void {
  try {
    localStorage.setItem(`${SCORES_STORAGE_PREFIX}${scopeKey}`, JSON.stringify(scores));
  } catch {
    // Abaikan jika storage penuh
  }
}

function getLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: StoredLocalAccount[]): void {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(accounts));
  } catch {
    // Abaikan jika storage penuh
  }
}

function mergeGuestScores(uid: string): HighScoresMap {
  const localForUser = loadLocalScores(uid);
  const guestScores = loadLocalScores('guest');
  return {
    snake: guestScores.snake.highScore > localForUser.snake.highScore ? guestScores.snake : localForUser.snake,
    memory: guestScores.memory.highScore > localForUser.memory.highScore ? guestScores.memory : localForUser.memory,
    whack: guestScores.whack.highScore > localForUser.whack.highScore ? guestScores.whack : localForUser.whack,
    tictactoe:
      guestScores.tictactoe.highScore > localForUser.tictactoe.highScore
        ? guestScores.tictactoe
        : localForUser.tictactoe,
  };
}

interface AuthContextValue {
  user: PortalUser | null;
  authReady: boolean;
  authNotice: string | null;
  highScores: HighScoresMap;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clearAuthNotice: () => void;
  recordGameScore: (gameId: GameId, score: number) => Promise<{ isNewRecord: boolean; bestScore: number }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [highScores, setHighScores] = useState<HighScoresMap>(() => loadLocalScores('guest'));

  // Tes koneksi Firestore hanya jika mode fallback Firebase aktif
  useEffect(() => {
    if (!isSupabaseConfigured) {
      testFirestoreConnection();
    }
  }, []);

  // Pantau autentikasi Supabase (jika dikonfigurasi) atau Firebase + Lokal
  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      const client = supabase;

      const handleSupabaseSession = async (
        sbUser: {
          id: string;
          email?: string;
          user_metadata?: Record<string, unknown>;
          app_metadata?: Record<string, unknown>;
        } | null
      ) => {
        if (!sbUser) {
          setUser(null);
          setHighScores(loadLocalScores('guest'));
          setAuthReady(true);
          return;
        }

        const metaName =
          (typeof sbUser.user_metadata?.full_name === 'string' && sbUser.user_metadata.full_name) ||
          (typeof sbUser.user_metadata?.name === 'string' && sbUser.user_metadata.name) ||
          sbUser.email?.split('@')[0] ||
          'Pemain Arcade';
        const avatarUrl =
          typeof sbUser.user_metadata?.avatar_url === 'string' ? sbUser.user_metadata.avatar_url : undefined;
        const provider = sbUser.app_metadata?.provider === 'google' ? 'google' : 'password';

        const portalUser: PortalUser = {
          uid: sbUser.id,
          displayName: metaName,
          email: sbUser.email || '',
          photoURL: avatarUrl,
          authProvider: provider,
          isCloudSynced: true,
        };
        setUser(portalUser);

        const merged = mergeGuestScores(portalUser.uid);
        try {
          await syncSupabaseProfile(portalUser);
          const cloudScores = await fetchUserScoresFromSupabase(portalUser.uid);
          for (const gId of ['snake', 'memory', 'whack', 'tictactoe'] as GameId[]) {
            const cloud = cloudScores[gId];
            if (cloud && cloud.highScore >= merged[gId].highScore) {
              merged[gId] = cloud;
            } else if (merged[gId].highScore > 0) {
              await saveGameScoreToSupabase(
                portalUser.uid,
                portalUser.displayName,
                portalUser.photoURL,
                gId,
                merged[gId].highScore,
                Math.max(1, merged[gId].gamesPlayed)
              );
            }
          }
        } catch {
          // Gunakan skor lokal jika tabel Supabase belum dibuat
        }

        saveLocalScores(portalUser.uid, merged);
        setHighScores(merged);
        setAuthReady(true);
      };

      void client.auth.getSession().then(({ data }) => {
        void handleSupabaseSession(data.session?.user ?? null);
      });

      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        void handleSupabaseSession(session?.user ?? null);
      });

      return () => {
        subscription.unsubscribe();
      };
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const providerId = firebaseUser.providerData[0]?.providerId;
        const portalUser: PortalUser = {
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pemain Arcade',
          email: firebaseUser.email || '',
          photoURL: firebaseUser.photoURL || undefined,
          authProvider: providerId === 'google.com' ? 'google' : 'password',
          isCloudSynced: Boolean(firebaseUser.emailVerified),
        };
        setUser(portalUser);

        const merged = mergeGuestScores(portalUser.uid);

        if (firebaseUser.emailVerified) {
          try {
            await syncUserProfileToFirestore(portalUser);
            const cloudScores = await fetchUserScoresFromFirestore(portalUser.uid);
            for (const gId of ['snake', 'memory', 'whack', 'tictactoe'] as GameId[]) {
              const cloud = cloudScores[gId];
              if (cloud && cloud.highScore >= merged[gId].highScore) {
                merged[gId] = cloud;
              } else if (merged[gId].highScore > 0) {
                await saveGameScoreToFirestore(
                  portalUser.uid,
                  portalUser.displayName,
                  portalUser.photoURL,
                  gId,
                  merged[gId].highScore,
                  Math.max(1, merged[gId].gamesPlayed)
                );
              }
            }
          } catch {
            // Tetap gunakan skor lokal jika sinkronisasi tertunda
          }
        }

        saveLocalScores(portalUser.uid, merged);
        setHighScores(merged);
        setAuthReady(true);
        return;
      }

      try {
        const savedLocal = localStorage.getItem(LOCAL_SESSION_KEY);
        if (savedLocal) {
          const parsedUser = JSON.parse(savedLocal) as PortalUser;
          setUser(parsedUser);
          setHighScores(loadLocalScores(parsedUser.uid));
          setAuthReady(true);
          return;
        }
      } catch {
        // Abaikan
      }

      setUser(null);
      setHighScores(loadLocalScores('guest'));
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthNotice(null);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) {
        throw new Error('Gagal memulai login Google Supabase. Pastikan provider Google aktif di dashboard Supabase.');
      }
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider);
      localStorage.removeItem(LOCAL_SESSION_KEY);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Jendela login Google ditutup sebelum selesai.');
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Browser memblokir jendela popup. Izinkan popup untuk melanjutkan dengan Google.');
      }
      throw new Error('Gagal masuk dengan Google. Silakan coba beberapa saat lagi.');
    }
  }, []);

  const registerWithEmail = useCallback(async (fullName: string, email: string, password: string) => {
    setAuthNotice(null);
    const cleanName = fullName.trim().slice(0, 80);
    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: cleanName },
        },
      });
      if (error) {
        throw new Error(error.message || 'Gagal mendaftar di Supabase.');
      }
      if (data.user && !data.session) {
        setAuthNotice(
          'Pendaftaran berhasil! Silakan periksa inbox email Anda untuk konfirmasi akun Supabase sebelum masuk.'
        );
      }
      return;
    }

    try {
      const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(credential.user, { displayName: cleanName });
      localStorage.removeItem(LOCAL_SESSION_KEY);
      setUser({
        uid: credential.user.uid,
        displayName: cleanName,
        email: cleanEmail,
        authProvider: 'password',
        isCloudSynced: credential.user.emailVerified,
      });
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/email-already-in-use') {
        throw new Error('Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('Password terlalu lemah. Gunakan minimal 6 karakter.');
      }
      if (code === 'auth/invalid-email') {
        throw new Error('Format alamat email tidak valid.');
      }
      if (code === 'auth/operation-not-allowed') {
        const accounts = getLocalAccounts();
        if (accounts.some((acc) => acc.email === cleanEmail)) {
          throw new Error('Email ini sudah terdaftar di sesi browser. Silakan masuk.');
        }
        const newAccount: StoredLocalAccount = {
          uid: `local_${simpleHash(cleanEmail)}`,
          displayName: cleanName,
          email: cleanEmail,
          passwordHash: simpleHash(password),
          createdAt: Date.now(),
        };
        saveLocalAccounts([...accounts, newAccount]);

        const localPortalUser: PortalUser = {
          uid: newAccount.uid,
          displayName: newAccount.displayName,
          email: newAccount.email,
          authProvider: 'password',
          isCloudSynced: false,
        };
        localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(localPortalUser));
        setUser(localPortalUser);
        setHighScores(loadLocalScores(localPortalUser.uid));
        setAuthNotice(
          'Akun dibuat pada sesi browser lokal. Tambahkan VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY di Secrets untuk menyambungkan ke proyek Supabase Anda.'
        );
        return;
      }
      throw new Error('Gagal membuat akun baru. Periksa kembali data Anda.');
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setAuthNotice(null);
    const cleanEmail = email.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        throw new Error('Email atau password salah, atau email belum dikonfirmasi di Supabase.');
      }
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      localStorage.removeItem(LOCAL_SESSION_KEY);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        const accounts = getLocalAccounts();
        const found = accounts.find(
          (acc) => acc.email === cleanEmail && acc.passwordHash === simpleHash(password)
        );
        if (!found) {
          throw new Error('Email atau password tidak cocok pada akun lokal. Jika belum punya akun, daftar terlebih dahulu.');
        }
        const localPortalUser: PortalUser = {
          uid: found.uid,
          displayName: found.displayName,
          email: found.email,
          authProvider: 'password',
          isCloudSynced: false,
        };
        localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(localPortalUser));
        setUser(localPortalUser);
        setHighScores(loadLocalScores(localPortalUser.uid));
        return;
      }

      const localFound = getLocalAccounts().find(
        (acc) => acc.email === cleanEmail && acc.passwordHash === simpleHash(password)
      );
      if (localFound) {
        const localPortalUser: PortalUser = {
          uid: localFound.uid,
          displayName: localFound.displayName,
          email: localFound.email,
          authProvider: 'password',
          isCloudSynced: false,
        };
        localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(localPortalUser));
        setUser(localPortalUser);
        setHighScores(loadLocalScores(localPortalUser.uid));
        return;
      }

      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        throw new Error('Email atau password salah. Periksa kembali kredensial Anda.');
      }
      throw new Error('Gagal masuk. Silakan coba kembali.');
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthNotice(null);
    localStorage.removeItem(LOCAL_SESSION_KEY);
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else if (auth.currentUser) {
      await signOut(auth);
    }
    setUser(null);
    setHighScores(loadLocalScores('guest'));
  }, []);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const recordGameScore = useCallback(
    async (gameId: GameId, score: number): Promise<{ isNewRecord: boolean; bestScore: number }> => {
      const cleanScore = Math.max(0, Math.round(score));
      const scopeKey = user?.uid ?? 'guest';
      const currentScores = loadLocalScores(scopeKey);
      const prev = currentScores[gameId];
      const isNewRecord = cleanScore > prev.highScore;
      const bestScore = Math.max(cleanScore, prev.highScore);
      const nextGamesPlayed = prev.gamesPlayed + 1;

      const updated: HighScoresMap = {
        ...currentScores,
        [gameId]: {
          highScore: bestScore,
          gamesPlayed: nextGamesPlayed,
          updatedAt: Date.now(),
        },
      };

      saveLocalScores(scopeKey, updated);
      setHighScores(updated);

      if (user?.isCloudSynced) {
        try {
          if (isSupabaseConfigured && supabase) {
            await saveGameScoreToSupabase(
              user.uid,
              user.displayName,
              user.photoURL,
              gameId,
              bestScore,
              nextGamesPlayed
            );
          } else {
            await saveGameScoreToFirestore(
              user.uid,
              user.displayName,
              user.photoURL,
              gameId,
              bestScore,
              nextGamesPlayed
            );
          }
        } catch {
          // Skor tetap tersimpan aman secara lokal
        }
      }

      return { isNewRecord, bestScore };
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        authNotice,
        highScores,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        clearAuthNotice,
        recordGameScore,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
