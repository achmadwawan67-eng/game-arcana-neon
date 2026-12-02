import { useMemo, useState } from 'react';
import { Gamepad2, Play, Trophy, X } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameArenaOverlay } from './components/GameArenaOverlay';
import { GameCard } from './components/GameCard';
import { GlobalLeaderboard } from './components/GlobalLeaderboard';
import { Header } from './components/Header';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GAMES_CATALOG, HERO_BANNER_PATH } from './data/gamesCatalog';
import { soundEngine } from './lib/sound';
import type { GameCategory, GameId } from './types/portal';

// --- Bagian UI Utama Portal Casual Games ---

function PortalContent() {
  const { user, authNotice, clearAuthNotice, highScores } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>('semua');
  const [activeGameId, setActiveGameId] = useState<GameId | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(() => soundEngine.isMuted());
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleToggleMute = () => {
    setIsMuted(soundEngine.toggleMute());
  };

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'semua') return GAMES_CATALOG;
    return GAMES_CATALOG.filter((game) => game.category === selectedCategory);
  }, [selectedCategory]);

  const totalSessions = useMemo(() => {
    return Object.values(highScores).reduce((sum, entry) => sum + entry.gamesPlayed, 0);
  }, [highScores]);

  return (
    <div id="beranda" className="min-h-screen bg-[#0B0F17] text-slate-100 flex flex-col">
      <Header
        onOpenAuth={() => setIsAuthModalOpen(true)}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
      />

      {/* Notifikasi Informasi Sesi Lokal (jika ada) */}
      {authNotice && (
        <div className="bg-amber-500/12 border-b border-amber-500/25 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs text-amber-200">
            <p>{authNotice}</p>
            <button
              type="button"
              onClick={clearAuthNotice}
              aria-label="Tutup pemberitahuan"
              className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {/* Hero Showcase */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10">
          <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-[#131A26] grid lg:grid-cols-12 items-stretch">
            {/* Kolom Teks Kiri */}
            <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center gap-6 z-10">
              <div className="space-y-3">
                <p className="text-xs sm:text-sm font-semibold text-amber-400">
                  Hiburan Browser Instan · Tanpa Unduh
                </p>
                <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.12] [text-wrap:balance]">
                  Mainkan Mini-Game Kasual Favoritmu Sekarang
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                  Koleksi game arcade ringan untuk mengisi waktu luang—mulai dari Snake Klasik, Memory Card Match, Tepuk Tikus Kilat, hingga duel Tic-Tac-Toe melawan Bot AI.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveGameId('snake');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-bold text-sm transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Mulai Bermain</span>
                </button>
                <a
                  href="#katalog"
                  className="px-5 py-3 rounded-xl bg-[#1A2333] hover:bg-white/10 border border-white/10 text-sm font-semibold text-white transition-colors"
                >
                  Lihat Semua Game
                </a>
              </div>

              {/* Ringkasan Statistik Ringkas */}
              <div className="pt-4 border-t border-white/8 grid grid-cols-3 gap-4 max-w-md">
                <div>
                  <span className="block text-[11px] text-slate-400">Koleksi Aktif</span>
                  <span className="font-mono-num text-lg font-bold text-white">4 Game</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-400">Sesi Dimainkan</span>
                  <span className="font-mono-num text-lg font-bold text-emerald-400">{totalSessions}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-400">Status Akun</span>
                  <span className="text-sm font-semibold text-amber-300 truncate block">
                    {user ? user.displayName : 'Tamu Lokal'}
                  </span>
                </div>
              </div>
            </div>

            {/* Kolom Visual Key-Art Kanan */}
            <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[320px] lg:min-h-full bg-[#0D131F]">
              {!heroImgFailed ? (
                <img
                  src={HERO_BANNER_PATH}
                  alt="Ilustrasi lounge arcade modern SakuArcade"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover lg:absolute lg:inset-0"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#131A26] to-[#0B0F17]">
                  <Gamepad2 className="w-16 h-16 text-amber-400/60" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#131A26] to-transparent pointer-events-none"
              />
            </div>
          </div>
        </section>

        {/* Katalog Mini-Game */}
        <section id="katalog" className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Pilih Mini-Game Kasual
              </h2>
              <p className="text-sm text-slate-400">
                Semua permainan langsung berjalan di browser dengan penyimpanan skor otomatis.
              </p>
            </div>

            {/* Filter Kategori Interaktif */}
            <div
              role="tablist"
              aria-label="Filter kategori game"
              className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#131A26] border border-white/10 self-start sm:self-auto"
            >
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'aksi', label: 'Refleks & Aksi' },
                  { id: 'memori', label: 'Asah Otak' },
                  { id: 'strategi', label: 'Strategi' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === tab.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedCategory(tab.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === tab.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredGames.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                highScore={highScores[game.id].highScore}
                gamesPlayed={highScores[game.id].gamesPlayed}
                onPlay={(id) => setActiveGameId(id)}
              />
            ))}
          </div>
        </section>

        {/* Papan Skor Tertinggi Pribadi & Peringkat Online */}
        <section id="skor-tertinggi" className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-8">
          <GlobalLeaderboard onOpenAuth={() => setIsAuthModalOpen(true)} />

          <div className="rounded-2xl bg-[#131A26] border border-white/10 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Papan Skor Tertinggi Anda
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  {user
                    ? `Tercatat untuk akun ${user.displayName}${user.isCloudSynced ? ' (tersinkron ke Cloud)' : ' (tersimpan di browser)'}.`
                    : 'Tersimpan otomatis di browser ini. Masuk dengan Google untuk menyimpan skor ke cloud.'}
                </p>
              </div>
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setIsAuthModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1A2333] hover:bg-white/10 border border-white/12 text-xs font-semibold text-amber-300 transition-colors self-start sm:self-auto cursor-pointer whitespace-nowrap"
                >
                  Login untuk Sinkronisasi
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="py-3 pr-4 font-medium">Nama Game</th>
                    <th className="py-3 px-4 font-medium">Kategori</th>
                    <th className="py-3 px-4 font-medium">Kontrol</th>
                    <th className="py-3 px-4 font-medium text-right">Dimainkan</th>
                    <th className="py-3 pl-4 font-medium text-right">Skor Tertinggi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 text-sm">
                  {GAMES_CATALOG.map((game) => {
                    const entry = highScores[game.id];
                    return (
                      <tr key={game.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 pr-4 font-semibold text-white whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setActiveGameId(game.id);
                            }}
                            className="hover:text-amber-400 transition-colors cursor-pointer text-left"
                          >
                            {game.title}
                          </button>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                          {game.categoryLabel}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 text-xs whitespace-nowrap">
                          {game.controlsHint}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-num text-slate-300">
                          {entry.gamesPlayed}x
                        </td>
                        <td className="py-3.5 pl-4 text-right font-mono-num font-bold text-amber-400 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Trophy className="w-3.5 h-3.5" />
                            {entry.highScore} {game.scoreUnit}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/8 bg-[#0B0F17] py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>SakuArcade — Portal Mini-Game Kasual Browser</span>
          <span>© Achmad Setiawan</span>
        </div>
      </footer>

      {/* Modal Login & Buat Akun Baru */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

      {/* Arena Layar Penuh saat Game Dimainkan */}
      {activeGameId && (
        <GameArenaOverlay
          activeGameId={activeGameId}
          onClose={() => setActiveGameId(null)}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PortalContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}
