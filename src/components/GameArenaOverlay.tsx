import { useEffect } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { soundEngine } from '../lib/sound';
import type { GameId } from '../types/portal';
import { MemoryMatchGame } from './games/MemoryMatchGame';
import { SnakeGame } from './games/SnakeGame';
import { TicTacToeGame } from './games/TicTacToeGame';
import { WhacAMoleGame } from './games/WhacAMoleGame';

// --- Bagian UI Arena Bermain Layar Penuh ---

interface GameArenaOverlayProps {
  activeGameId: GameId;
  onClose: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export function GameArenaOverlay({
  activeGameId,
  onClose,
  isMuted,
  onToggleMute,
}: GameArenaOverlayProps) {
  const gameInfo = GAMES_CATALOG.find((g) => g.id === activeGameId)!;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeGameId !== 'snake') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGameId, onClose]);

  return (
    <div
      className="fixed inset-0 z-40 bg-[#0B0F17] flex flex-col overflow-y-auto"
      role="region"
      aria-label={`Arena permainan ${gameInfo.title}`}
    >
      {/* Perimeter Bar Minimal */}
      <div className="border-b border-white/8 bg-[#0B0F17]/95 px-4 sm:px-6 h-14 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131A26] hover:bg-[#1A2333] border border-white/10 text-xs sm:text-sm font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </button>
          <h2 className="font-display font-bold text-base sm:text-lg text-white truncate">
            {gameInfo.title}
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap">
            © Achmad Setiawan
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
            className="w-9 h-9 rounded-lg border border-white/10 bg-[#131A26] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </div>

      {/* Konten Game Utama */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        {activeGameId === 'snake' && <SnakeGame />}
        {activeGameId === 'memory' && <MemoryMatchGame />}
        {activeGameId === 'whack' && <WhacAMoleGame />}
        {activeGameId === 'tictactoe' && <TicTacToeGame />}
      </main>
    </div>
  );
}
