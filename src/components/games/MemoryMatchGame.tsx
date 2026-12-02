import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Crown, Diamond, Flame, Rocket, RotateCcw, Shield, Star, Trophy, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { soundEngine } from '../../lib/sound';

// --- Bagian Logika Game: Memory Card Match ---

type GameState = 'TITLE_MENU' | 'PLAYING' | 'VICTORY';
type Difficulty = 'relaxed' | 'classic';

interface MemoryCard {
  uid: number;
  pairId: string;
  label: string;
  colorClass: string;
  flipped: boolean;
  matched: boolean;
}

const SYMBOL_POOL = [
  { pairId: 'rocket', label: 'Roket', colorClass: 'text-amber-400', Icon: Rocket },
  { pairId: 'diamond', label: 'Berlian', colorClass: 'text-sky-400', Icon: Diamond },
  { pairId: 'zap', label: 'Petir', colorClass: 'text-yellow-300', Icon: Zap },
  { pairId: 'crown', label: 'Mahkota', colorClass: 'text-amber-300', Icon: Crown },
  { pairId: 'flame', label: 'Api', colorClass: 'text-rose-400', Icon: Flame },
  { pairId: 'shield', label: 'Perisai', colorClass: 'text-emerald-400', Icon: Shield },
  { pairId: 'compass', label: 'Kompas', colorClass: 'text-cyan-300', Icon: Compass },
  { pairId: 'star', label: 'Bintang', colorClass: 'text-orange-400', Icon: Star },
];

function createDeck(difficulty: Difficulty): MemoryCard[] {
  const pairCount = difficulty === 'relaxed' ? 6 : 8;
  const chosen = SYMBOL_POOL.slice(0, pairCount);
  const deck: MemoryCard[] = [];
  let uid = 1;

  for (const sym of chosen) {
    deck.push({ uid: uid++, pairId: sym.pairId, label: sym.label, colorClass: sym.colorClass, flipped: false, matched: false });
    deck.push({ uid: uid++, pairId: sym.pairId, label: sym.label, colorClass: sym.colorClass, flipped: false, matched: false });
  }

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function MemoryMatchGame() {
  const { highScores, recordGameScore } = useAuth();
  const bestScore = highScores.memory.highScore;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('classic');
  const [cards, setCards] = useState<MemoryCard[]>(() => createDeck('classic'));
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const lockRef = useRef(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gameState]);

  const startGame = useCallback(
    (mode: Difficulty = difficulty) => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      lockRef.current = false;
      soundEngine.playClick();
      setDifficulty(mode);
      setCards(createDeck(mode));
      setSelectedIndices([]);
      setMoves(0);
      setStreak(0);
      setElapsedSec(0);
      setFinalScore(0);
      setIsNewRecord(false);
      setGameState('PLAYING');
    },
    [difficulty]
  );

  const handleCardClick = (index: number) => {
    if (gameState !== 'PLAYING' || lockRef.current) return;
    const clicked = cards[index];
    if (clicked.flipped || clicked.matched) return;

    soundEngine.playFlip();

    const nextCards = cards.map((card, i) => (i === index ? { ...card, flipped: true } : card));
    setCards(nextCards);

    const nextSelected = [...selectedIndices, index];
    setSelectedIndices(nextSelected);

    if (nextSelected.length === 2) {
      lockRef.current = true;
      const [firstIdx, secondIdx] = nextSelected;
      const firstCard = nextCards[firstIdx];
      const secondCard = nextCards[secondIdx];
      const nextMoves = moves + 1;
      setMoves(nextMoves);

      if (firstCard.pairId === secondCard.pairId) {
        timeoutRef.current = window.setTimeout(async () => {
          soundEngine.playMatch();
          const nextStreak = streak + 1;
          setStreak(nextStreak);

          const matchedDeck = nextCards.map((c, i) =>
            i === firstIdx || i === secondIdx ? { ...c, matched: true } : c
          );
          setCards(matchedDeck);
          setSelectedIndices([]);
          lockRef.current = false;

          if (matchedDeck.every((c) => c.matched)) {
            const pairTotal = matchedDeck.length / 2;
            const basePoints = pairTotal * 120;
            const efficiencyBonus = Math.max(0, (pairTotal * 3 - nextMoves) * 25);
            const speedBonus = Math.max(0, 240 - elapsedSec * 3);
            const computed = Math.max(100, basePoints + efficiencyBonus + speedBonus);

            setFinalScore(computed);
            setGameState('VICTORY');
            soundEngine.playWin();
            const res = await recordGameScore('memory', computed);
            setIsNewRecord(res.isNewRecord);
          }
        }, 180);
      } else {
        timeoutRef.current = window.setTimeout(() => {
          soundEngine.playMismatch();
          setStreak(0);
          setCards((prev) =>
            prev.map((c, i) => (i === firstIdx || i === secondIdx ? { ...c, flipped: false } : c))
          );
          setSelectedIndices([]);
          lockRef.current = false;
        }, 620);
      }
    }
  };

  const renderIcon = (pairId: string, colorClass: string) => {
    const found = SYMBOL_POOL.find((item) => item.pairId === pairId);
    if (!found) return null;
    const Icon = found.Icon;
    return <Icon className={`w-7 h-7 sm:w-8 sm:h-8 ${colorClass}`} />;
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4">
      {/* HUD Permainan */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#131A26] border border-white/10">
        <div className="flex items-center gap-4 sm:gap-6">
          <div>
            <span className="block text-[11px] text-slate-400">Langkah</span>
            <span className="font-mono-num text-lg sm:text-xl font-bold text-white">{moves}</span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Waktu</span>
            <span className="font-mono-num text-lg sm:text-xl font-bold text-sky-400">{elapsedSec}d</span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Kombo</span>
            <span className="font-mono-num text-lg sm:text-xl font-bold text-emerald-400">{streak}x</span>
          </div>
          <div className="hidden sm:block h-7 w-px bg-white/10" />
          <div className="hidden sm:block">
            <span className="block text-[11px] text-slate-400">Skor Terbaik</span>
            <span className="font-mono-num text-lg sm:text-xl font-bold text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              {bestScore}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => startGame(difficulty)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A2333] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Acak Ulang</span>
        </button>
      </div>

      {/* Area Papan Kartu */}
      <div className="relative w-full max-w-[480px] rounded-2xl bg-[#131A26] border border-white/10 p-4 sm:p-5 shadow-2xl">
        {gameState === 'TITLE_MENU' ? (
          <div className="py-10 px-4 flex flex-col items-center text-center gap-5">
            <h3 className="font-display text-2xl font-bold text-white">Memory Card Match</h3>
            <p className="text-sm text-slate-300 max-w-sm leading-relaxed">
              Pilih tingkat kesulitan dan temukan seluruh pasangan kartu dengan langkah sesedikit dan secepat mungkin.
            </p>
            <div className="flex items-center gap-2 p-1 rounded-xl bg-[#0B0F17] border border-white/10">
              <button
                type="button"
                onClick={() => setDifficulty('relaxed')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  difficulty === 'relaxed' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Santai (4×3)
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('classic')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  difficulty === 'classic' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Klasik (4×4)
              </button>
            </div>
            <button
              type="button"
              onClick={() => startGame(difficulty)}
              className="px-6 py-3 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              Mulai Bermain
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
            {cards.map((card, index) => {
              const isOpen = card.flipped || card.matched;
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleCardClick(index)}
                  disabled={isOpen || gameState !== 'PLAYING'}
                  aria-label={isOpen ? card.label : `Kartu tertutup ${index + 1}`}
                  className="card-perspective aspect-square w-full min-h-[56px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-xl"
                >
                  <div className={`card-inner relative w-full h-full ${isOpen ? 'is-flipped' : ''}`}>
                    {/* Sisi Depan Tertutup */}
                    <div className="card-face absolute inset-0 rounded-xl bg-[#1A2333] hover:bg-[#222D40] border border-white/12 flex items-center justify-center transition-colors">
                      <div className="w-6 h-6 rounded-md border border-sky-400/30 rotate-45 flex items-center justify-center">
                        <div className="w-2 h-2 rounded-xs bg-sky-400/50" />
                      </div>
                    </div>

                    {/* Sisi Terbuka */}
                    <div
                      className={`card-face card-face-back absolute inset-0 rounded-xl flex items-center justify-center border transition-colors ${
                        card.matched
                          ? 'bg-emerald-500/15 border-emerald-400/50'
                          : 'bg-[#0B0F17] border-sky-400/50'
                      }`}
                    >
                      {renderIcon(card.pairId, card.colorClass)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {gameState === 'VICTORY' && (
          <div className="mt-5 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div>
              <p className="text-xs font-semibold text-emerald-400">
                {isNewRecord ? 'Rekor Tertinggi Baru!' : 'Semua Pasangan Ditemukan!'}
              </p>
              <p className="font-display text-xl font-bold text-white mt-0.5">
                Skor Akhir: <span className="font-mono-num text-sky-400">{finalScore}</span>{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({moves} langkah · {elapsedSec} detik)
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => startGame(difficulty)}
              className="px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm transition-colors cursor-pointer shrink-0"
            >
              Main Lagi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
