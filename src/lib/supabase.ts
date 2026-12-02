import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { GameId, GlobalLeaderboardEntry, HighScoresMap, PortalUser } from '../types/portal';

// --- Bagian Konfigurasi & Layanan Supabase ---

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  supabaseUrl !== 'MY_SUPABASE_URL' &&
  supabaseAnonKey !== 'MY_SUPABASE_ANON_KEY' &&
  supabaseUrl.startsWith('http');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function syncSupabaseProfile(user: PortalUser): Promise<void> {
  if (!supabase) return;
  const displayName = (user.displayName || 'Pemain Arcade').trim().slice(0, 80) || 'Pemain Arcade';
  const avatarUrl = user.photoURL ? user.photoURL.slice(0, 512) : null;

  await supabase.from('profiles').upsert(
    {
      id: user.uid,
      display_name: displayName,
      avatar_url: avatarUrl,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
}

export async function fetchUserScoresFromSupabase(uid: string): Promise<Partial<HighScoresMap>> {
  if (!supabase) return {};

  const { data, error } = await supabase
    .from('game_scores')
    .select('game_id, high_score, games_played, updated_at')
    .eq('user_id', uid);

  if (error || !data) return {};

  const loaded: Partial<HighScoresMap> = {};
  for (const row of data) {
    const gameId = row.game_id as GameId;
    if (['snake', 'memory', 'whack', 'tictactoe'].includes(gameId)) {
      loaded[gameId] = {
        highScore: typeof row.high_score === 'number' ? row.high_score : 0,
        gamesPlayed: typeof row.games_played === 'number' ? row.games_played : 1,
        updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
      };
    }
  }
  return loaded;
}

export async function saveGameScoreToSupabase(
  uid: string,
  displayName: string,
  photoURL: string | undefined,
  gameId: GameId,
  highScore: number,
  gamesPlayed: number
): Promise<void> {
  if (!supabase) return;

  const boundedScore = Math.max(0, Math.min(1000000, Math.round(highScore)));
  const boundedGames = Math.max(1, Math.min(1000000, Math.round(gamesPlayed)));
  const safeName = (displayName || 'Pemain Arcade').trim().slice(0, 80) || 'Pemain Arcade';
  const safeAvatar = photoURL ? photoURL.slice(0, 512) : null;

  await supabase.from('game_scores').upsert(
    {
      user_id: uid,
      display_name: safeName,
      avatar_url: safeAvatar,
      game_id: gameId,
      high_score: boundedScore,
      games_played: boundedGames,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,game_id' }
  );
}

export function subscribeSupabaseLeaderboard(
  onData: (entries: GlobalLeaderboardEntry[]) => void,
  onError?: (message: string) => void
): () => void {
  if (!supabase) {
    onData([]);
    return () => {};
  }

  const client = supabase;
  let cancelled = false;

  const loadTopScores = async () => {
    const { data, error } = await client
      .from('game_scores')
      .select('id, user_id, display_name, avatar_url, game_id, high_score')
      .gt('high_score', 0)
      .order('high_score', { ascending: false })
      .limit(100);

    if (cancelled) return;

    if (error) {
      onError?.(error.message);
      return;
    }

    const mapped: GlobalLeaderboardEntry[] = (data || [])
      .filter((row) => ['snake', 'memory', 'whack', 'tictactoe'].includes(row.game_id))
      .map((row) => ({
        id: String(row.id),
        userId: String(row.user_id),
        displayName: String(row.display_name || 'Pemain'),
        photoURL: typeof row.avatar_url === 'string' ? row.avatar_url : undefined,
        gameId: row.game_id as GameId,
        highScore: typeof row.high_score === 'number' ? row.high_score : 0,
      }));

    onData(mapped);
  };

  void loadTopScores();

  const channel = client
    .channel('sakuarcade-leaderboard-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'game_scores' },
      () => {
        void loadTopScores();
      }
    )
    .subscribe();

  return () => {
    cancelled = true;
    void client.removeChannel(channel);
  };
}
