import { useCallback, useEffect, useRef, useState } from 'react';
import { Bomb, Crown, RotateCcw, Timer, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { soundEngine } from '../../lib/sound';

// --- Bagian Logika Game: Tepuk Tikus Kilat (Whac-A-Mole) ---

type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type HoleEntityType = 'normal' | 'golden' | 'bomb';

interface HoleState {
  active: boolean;
  type: HoleEntityType;
  hitFeedback: string | null;
  hitKey: number;
}

const ROUND_SECONDS = 30;
const HOLE_COUNT = 9;

function createEmptyHoles(): HoleState[] {
  return Array.from({ length: HOLE_COUNT }, () => ({
    active: false,
    type: 'normal',
    hitFeedback: null,
    hitKey: 0,
  }));
}

export function WhacAMoleGame() {
  const { highScores, recordGameScore } = useAuth();
  const bestScore = highScores.whack.highScore;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [holes, setHoles] = useState<HoleState[]>(createEmptyHoles);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const timeLeftRef = useRef(ROUND_SECONDS);
  const stateRef = useRef<GameState>('TITLE_MENU');
  const spawnTimerRef = useRef<number | null>(null);
  const hideTimersRef = useRef<Record<number, number>>({});

  const clearAllTimers = useCallback(() => {
    if (spawnTimerRef.current) {
      window.clearTimeout(spawnTimerRef.current);
      spawnTimerRef.current = null;
    }
    Object.values(hideTimersRef.current).forEach((t) => window.clearTimeout(t));
    hideTimersRef.current = {};
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const scheduleNextSpawn = useCallback(() => {
    if (stateRef.current !== 'PLAYING') return;

    const progress = 1 - timeLeftRef.current / ROUND_SECONDS;
    const delayMs = Math.max(310, 740 - progress * 380);

    spawnTimerRef.current = window.setTimeout(() => {
      if (stateRef.current !== 'PLAYING') return;

      setHoles((prev) => {
        const inactiveIndices = prev
          .map((h, idx) => (!h.active ? idx : -1))
          .filter((idx) => idx !== -1);
        if (inactiveIndices.length === 0) return prev;

        const targetIdx = inactiveIndices[Math.floor(Math.random() * inactiveIndices.length)];
        const roll = Math.random();
        const type: HoleEntityType = roll < 0.16 ? 'bomb' : roll < 0.34 ? 'golden' : 'normal';
        const visibleDuration = Math.max(520, (type === 'golden' ? 760 : 980) - progress * 320);

        if (hideTimersRef.current[targetIdx]) {
          window.clearTimeout(hideTimersRef.current[targetIdx]);
        }

        hideTimersRef.current[targetIdx] = window.setTimeout(() => {
          setHoles((curr) =>
            curr.map((h, idx) => (idx === targetIdx && h.active ? { ...h, active: false } : h))
          );
        }, visibleDuration);

        return prev.map((h, idx) => (idx === targetIdx ? { ...h, active: true, type } : h));
      });

      scheduleNextSpawn();
    }, delayMs);
  }, []);

  const startGame = useCallback(() => {
    clearAllTimers();
    soundEngine.playClick();
    scoreRef.current = 0;
    comboRef.current = 0;
    timeLeftRef.current = ROUND_SECONDS;
    stateRef.current = 'PLAYING';
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SECONDS);
    setIsNewRecord(false);
    setHoles(createEmptyHoles());
    setGameState('PLAYING');
    scheduleNextSpawn();
  }, [clearAllTimers, scheduleNextSpawn]);

  // Hitung mundur 30 detik
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const interval = window.setInterval(async () => {
      timeLeftRef.current -= 1;
      setTimeLeft(timeLeftRef.current);

      if (timeLeftRef.current <= 0) {
        clearAllTimers();
        stateRef.current = 'GAME_OVER';
        setGameState('GAME_OVER');
        setHoles(createEmptyHoles());
        soundEngine.playWin();
        const res = await recordGameScore('whack', scoreRef.current);
        setIsNewRecord(res.isNewRecord && scoreRef.current > 0);
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [gameState, clearAllTimers, recordGameScore]);

  const handleWhack = useCallback((index: number) => {
    if (stateRef.current !== 'PLAYING') return;

    setHoles((prev) => {
      const hole = prev[index];
      if (!hole.active) return prev;

      if (hideTimersRef.current[index]) {
        window.clearTimeout(hideTimersRef.current[index]);
        delete hideTimersRef.current[index];
      }

      let delta = 0;
      let feedback = '';

      if (hole.type === 'bomb') {
        soundEngine.playBomb();
        delta = -15;
        comboRef.current = 0;
        feedback = '-15';
      } else {
        comboRef.current += 1;
        const multiplier = comboRef.current >= 5 ? 2 : 1;
        const base = hole.type === 'golden' ? 30 : 10;
        delta = base * multiplier;
        feedback = `+${delta}`;
        if (hole.type === 'golden') {
          soundEngine.playBonus();
        } else {
          soundEngine.playWhack();
        }
      }

      scoreRef.current = Math.max(0, scoreRef.current + delta);
      setScore(scoreRef.current);
      setCombo(comboRef.current);

      return prev.map((h, i) =>
        i === index
          ? {
              ...h,
              active: false,
              hitFeedback: feedback,
              hitKey: h.hitKey + 1,
            }
          : h
      );
    });
  }, []);

  // Dukungan shortcut keyboard 1-9
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current !== 'PLAYING') return;
      const num = Number(e.key);
      if (num >= 1 && num <= 9) {
        handleWhack(num - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleWhack]);

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4">
      {/* HUD Permainan */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#131A26] border border-white/10">
        <div className="flex items-center gap-4 sm:gap-6">
          <div>
            <span className="block text-[11px] text-slate-400">Skor</span>
            <span className="font-mono-num text-xl font-bold text-amber-400">{score}</span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Sisa Waktu</span>
            <span
              className={`font-mono-num text-xl font-bold flex items-center gap-1 ${
                timeLeft <= 7 ? 'text-rose-400' : 'text-white'
              }`}
            >
              <Timer className="w-4 h-4" />
              {timeLeft}d
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Kombo</span>
            <span className="font-mono-num text-xl font-bold text-emerald-400">
              {combo >= 5 ? '2x' : `${combo} hit`}
            </span>
          </div>
          <div className="hidden sm:block h-7 w-px bg-white/10" />
          <div className="hidden sm:block">
            <span className="block text-[11px] text-slate-400">Skor Tertinggi</span>
            <span className="font-mono-num text-xl font-bold text-amber-300 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              {Math.max(bestScore, score)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={startGame}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A2333] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Mulai Ulang</span>
        </button>
      </div>

      {/* Papan 3x3 Arcade */}
      <div className="relative w-full max-w-[460px] rounded-2xl bg-[#131A26] border border-white/10 p-5 sm:p-6 shadow-2xl">
        <div className="grid grid-cols-3 gap-3.5 sm:gap-4">
          {holes.map((hole, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleWhack(idx)}
              disabled={gameState !== 'PLAYING'}
              aria-label={`Lubang ${idx + 1}`}
              className="relative aspect-square rounded-2xl bg-[#0B0F17] border border-white/10 flex items-center justify-center overflow-hidden active:scale-95 transition-transform cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {/* Nomor Lubang */}
              <span className="absolute top-2 left-2.5 text-[10px] font-mono-num text-slate-600">
                {idx + 1}
              </span>

              {/* Bayangan Dasar Lubang */}
              <div className="w-3/4 h-4 rounded-full bg-black/70 border border-white/5 mt-10" />

              {/* Karakter Pop-up */}
              <div
                className={`absolute inset-0 flex items-center justify-center transition-all duration-150 ${
                  hole.active ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-8 opacity-0 scale-75 pointer-events-none'
                }`}
              >
                {hole.type === 'bomb' ? (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-rose-500/20 border-2 border-rose-400 flex flex-col items-center justify-center gap-0.5">
                    <Bomb className="w-8 h-8 text-rose-400" />
                    <span className="text-[10px] font-bold text-rose-300">AWAS</span>
                  </div>
                ) : hole.type === 'golden' ? (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex flex-col items-center justify-center gap-0.5">
                    <Crown className="w-8 h-8 text-amber-300" />
                    <span className="text-[10px] font-bold text-amber-200">+30</span>
                  </div>
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 flex flex-col items-center justify-center">
                    <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                      <circle cx="24" cy="26" r="16" fill="#A16207" stroke="#FDE68A" strokeWidth="2" />
                      <circle cx="18" cy="22" r="2.6" fill="#0B0F17" />
                      <circle cx="30" cy="22" r="2.6" fill="#0B0F17" />
                      <ellipse cx="24" cy="28" rx="4.5" ry="3.2" fill="#FDA4AF" />
                    </svg>
                  </div>
                )}
              </div>

              {/* Skor Melayang */}
              {hole.hitFeedback && (
                <span
                  key={hole.hitKey}
                  className={`animate-pop-score pointer-events-none absolute top-3 font-mono-num text-sm font-bold ${
                    hole.hitFeedback.startsWith('-') ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {hole.hitFeedback}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Overlay Menu Judul */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 rounded-2xl bg-[#0B0F17]/90 flex flex-col items-center justify-center p-6 text-center gap-4">
            <h3 className="font-display text-2xl font-bold text-white">Tepuk Tikus Kilat</h3>
            <p className="text-sm text-slate-300 max-w-xs leading-relaxed">
              Ketuk tikus biasa (+10) dan raja mahkota emas (+30). Hindari bom merah (-15)! Capai 5 pukulan beruntun untuk poin ganda 2x.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              Mulai 30 Detik
            </button>
            <p className="text-xs text-slate-400">Klik / Ketuk Lubang atau Tekan Tombol 1–9</p>
          </div>
        )}

        {/* Overlay Game Over */}
        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 rounded-2xl bg-[#0B0F17]/92 flex flex-col items-center justify-center p-6 text-center gap-3">
            <span className="text-xs font-semibold text-amber-400">Waktu Habis</span>
            <h3 className="font-display text-2xl font-bold text-white">
              Skor Akhir: <span className="font-mono-num text-amber-400">{score}</span>
            </h3>
            {isNewRecord && (
              <p className="text-xs font-semibold text-emerald-400">Rekor Tertinggi Baru Tercatat!</p>
            )}
            <button
              type="button"
              onClick={startGame}
              className="mt-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              Main Lagi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
