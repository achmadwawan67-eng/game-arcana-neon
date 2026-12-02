import { useEffect, useMemo, useState } from 'react';
import { Globe, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { subscribeGlobalLeaderboard } from '../lib/firebase';
import { isSupabaseConfigured, subscribeSupabaseLeaderboard } from '../lib/supabase';
import { soundEngine } from '../lib/sound';
import type { GameId, GlobalLeaderboardEntry } from '../types/portal';

// --- Bagian UI Papan Peringkat Global Online ---

interface GlobalLeaderboardProps {
  onOpenAuth: () => void;
}

export function GlobalLeaderboard({ onOpenAuth }: GlobalLeaderboardProps) {
  const { user, authReady } = useAuth();
  const [activeGameId, setActiveGameId] = useState<GameId>('snake');
  const [entries, setEntries] = useState<GlobalLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const canShowLeaderboard = isSupabaseConfigured ? authReady : Boolean(authReady && user?.isCloudSynced);

  useEffect(() => {
    if (!canShowLeaderboard) {
      setEntries([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    if (isSupabaseConfigured) {
      const unsubscribe = subscribeSupabaseLeaderboard(
        (data) => {
          setEntries(data);
          setLoading(false);
        },
        () => {
          setLoading(false);
        }
      );
      return () => unsubscribe();
    }

    const unsubscribe = subscribeGlobalLeaderboard(
      (data) => {
        setEntries(data);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [canShowLeaderboard]);

  const activeGame = GAMES_CATALOG.find((g) => g.id === activeGameId)!;

  const topForGame = useMemo(() => {
    return entries
      .filter((item) => item.gameId === activeGameId)
      .sort((a, b) => b.highScore - a.highScore)
      .slice(0, 10);
  }, [entries, activeGameId]);

  return (
    <div className="rounded-2xl bg-[#131A26] border border-white/10 p-6 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
            <Globe className="w-4 h-4 shrink-0" />
            <span>
              {isSupabaseConfigured ? 'Peringkat Online Real-Time · Supabase' : 'Peringkat Online Real-Time'}
            </span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-white mt-1">
            Papan Peringkat Pemain Asli
          </h3>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Bandingkan skor tertinggimu secara langsung dengan pemain lain di seluruh dunia.
          </p>
        </div>

        {/* Pilihan Game */}
        <div
          role="tablist"
          aria-label="Pilih game papan peringkat global"
          className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0B0F17] border border-white/10 self-start lg:self-auto"
        >
          {GAMES_CATALOG.map((game) => (
            <button
              key={game.id}
              type="button"
              role="tab"
              aria-selected={activeGameId === game.id}
              onClick={() => {
                soundEngine.playClick();
                setActiveGameId(game.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeGameId === game.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {game.title}
            </button>
          ))}
        </div>
      </div>

      {!canShowLeaderboard ? (
        <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-6 sm:p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-white">
            Masuk dengan Google untuk Melihat & Masuk Papan Peringkat Online
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Demi keamanan akun, papan peringkat pemain online ditampilkan setelah Anda masuk menggunakan akun Google terverifikasi (atau setelah variabel Supabase dikonfigurasi di Secrets).
          </p>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenAuth();
            }}
            className="mt-1 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            Login dengan Google
          </button>
        </div>
      ) : loading ? (
        <div className="py-10 text-center text-sm text-slate-400">
          Memuat peringkat pemain online...
        </div>
      ) : topForGame.length === 0 ? (
        <div className="rounded-xl bg-[#0B0F17] border border-white/8 p-6 text-center space-y-1.5">
          <p className="text-sm font-semibold text-white">Belum ada skor tercatat untuk {activeGame.title}</p>
          <p className="text-xs text-slate-400">
            {user
              ? 'Jadilah pemain pertama yang mencetak rekor online di game ini!'
              : 'Login untuk mulai mencatat skor Anda ke papan peringkat online.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs text-slate-400">
                <th className="py-3 pr-3 font-medium w-14">Rank</th>
                <th className="py-3 px-3 font-medium">Pemain</th>
                <th className="py-3 pl-3 font-medium text-right">Skor Tertinggi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-sm">
              {topForGame.map((entry, idx) => {
                const isSelf = user?.uid === entry.userId;
                const initials = entry.displayName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <tr
                    key={entry.id}
                    className={isSelf ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02] transition-colors'}
                  >
                    <td className="py-3 pr-3 font-mono-num font-bold text-slate-300">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {entry.photoURL ? (
                          <img
                            src={entry.photoURL}
                            alt={entry.displayName}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover border border-white/15 shrink-0"
                          />
                        ) : (
                          <span className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                            {initials}
                          </span>
                        )}
                        <span className="font-semibold text-white truncate max-w-[180px] sm:max-w-xs">
                          {entry.displayName}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-emerald-400">(Anda)</span>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pl-3 text-right font-mono-num font-bold text-amber-400 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5" />
                        {entry.highScore} {activeGame.scoreUnit}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
