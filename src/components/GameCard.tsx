import { useState } from 'react';
import { Gamepad2, Play, Trophy } from 'lucide-react';
import { soundEngine } from '../lib/sound';
import type { GameCatalogItem, GameId } from '../types/portal';

// --- Bagian UI Kartu Katalog Game ---

interface GameCardProps {
  game: GameCatalogItem;
  highScore: number;
  gamesPlayed: number;
  onPlay: (gameId: GameId) => void;
}

const ACCENT_BUTTON: Record<GameCatalogItem['accentColor'], string> = {
  emerald: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
  sky: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
  amber: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
  rose: 'bg-rose-500 hover:bg-rose-400 text-white',
};

export function GameCard({ game, highScore, gamesPlayed, onPlay }: GameCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const handleLaunch = () => {
    soundEngine.playClick();
    onPlay(game.id);
  };

  return (
    <article className="group rounded-2xl bg-[#131A26] border border-white/10 overflow-hidden flex flex-col transition-transform duration-200 ease-out hover:-translate-y-1 hover:border-white/20">
      {/* Thumbnail 4:3 dengan fallback CSS/SVG */}
      <div className="relative aspect-[4/3] w-full bg-[#0D131F] overflow-hidden">
        {!imgFailed ? (
          <img
            src={game.imagePath}
            alt={`Ilustrasi game ${game.title}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#131A26] to-[#0B0F17] text-slate-400">
            <Gamepad2 className="w-10 h-10 text-amber-400" />
            <span className="font-display font-bold text-sm text-white">{game.title}</span>
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#131A26] via-transparent to-transparent opacity-70 pointer-events-none"
        />
      </div>

      {/* Konten Kartu */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{game.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{game.durationHint}</span>
          </div>
          <h3 className="font-display text-xl font-bold text-white tracking-tight">
            {game.title}
          </h3>
          <p className="text-sm text-slate-300 leading-relaxed">{game.subtitle}</p>
        </div>

        <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] text-slate-400">Skor Tertinggi</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-mono-num text-sm font-bold text-white">
                {highScore} {game.scoreUnit}
              </span>
              {gamesPlayed > 0 && (
                <span className="text-[11px] text-slate-500 font-mono-num">
                  ({gamesPlayed}x)
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${ACCENT_BUTTON[game.accentColor]}`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Mainkan</span>
          </button>
        </div>
      </div>
    </article>
  );
}
