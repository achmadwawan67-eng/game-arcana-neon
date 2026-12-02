import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { soundEngine } from '../lib/sound';

// --- Bagian UI Header & Penempatan Copyright ---

interface HeaderProps {
  onOpenAuth: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export function Header({ onOpenAuth, isMuted, onToggleMute }: HeaderProps) {
  const { user, logout } = useAuth();

  const initials = user?.displayName
    ? user.displayName
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'P';

  return (
    <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0B0F17]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
        {/* Zona 1: Logo & Wordmark Tunggal */}
        <a
          href="#beranda"
          className="flex items-center gap-2 sm:gap-2.5 text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="w-6 h-6 sm:w-7 sm:h-7 shrink-0"
          >
            <rect x="2" y="2" width="28" height="28" rx="7" fill="#131A26" stroke="#F59E0B" strokeWidth="1.75" />
            <path
              d="M11 12.5V19.5M7.5 16H14.5"
              stroke="#10B981"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="20.5" cy="14" r="1.75" fill="#F59E0B" />
            <circle cx="23.5" cy="18" r="1.75" fill="#38BDF8" />
          </svg>
          <span className="font-display font-bold text-base sm:text-xl tracking-tight">
            SakuArcade
          </span>
        </a>

        {/* Zona 2: Navigasi Ringkas Desktop */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300">
          <a
            href="#katalog"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-amber-400"
          >
            Katalog Game
          </a>
          <a
            href="#skor-tertinggi"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-amber-400"
          >
            Skor Tertinggi
          </a>
        </nav>

        {/* Zona 3: Kontrol Audio, Copyright Wajib & Autentikasi Pengguna */}
        <div className="flex items-center gap-2 sm:gap-3.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => {
              onToggleMute();
              if (isMuted) {
                setTimeout(() => soundEngine.playClick(), 20);
              }
            }}
            aria-label={isMuted ? 'Aktifkan suara game' : 'Bisukan suara game'}
            title={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
            className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/10 bg-[#131A26] text-slate-300 hover:text-white hover:border-white/20 transition-colors shrink-0 cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          {/* Identitas Kepemilikan Wajib di Pojok Kanan Atas */}
          <span className="text-[11px] sm:text-xs font-medium text-slate-400 whitespace-nowrap shrink-0 select-none border-r border-white/10 pr-2 sm:pr-3">
            © Achmad Setiawan
          </span>

          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover border border-amber-400/50 shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                )}
                <span className="text-xs sm:text-sm font-semibold text-white truncate max-w-[72px] sm:max-w-[140px]">
                  {user.displayName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  logout();
                }}
                aria-label="Logout"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg border border-white/12 bg-[#131A26] hover:bg-[#1A2333] text-xs font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="hidden xs:inline sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenAuth();
              }}
              className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login / Daftar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
