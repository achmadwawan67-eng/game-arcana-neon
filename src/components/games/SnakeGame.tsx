import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { soundEngine } from '../../lib/sound';

// --- Bagian Logika Game: Snake Klasik ---

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type Point = { x: number; y: number };

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const GRID_SIZE = 20;
const BASE_STEP_MS = 130;
const MIN_STEP_MS = 68;

export function SnakeGame() {
  const { highScores, recordGameScore } = useAuth();
  const bestScore = highScores.snake.highScore;

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<GameState>('TITLE_MENU');
  const scoreRef = useRef(0);

  // State simulasi terisolasi dari React re-render
  const simRef = useRef<{
    snake: Point[];
    dir: Point;
    dirQueue: Point[];
    food: Point;
    bonusFood: (Point & { ttl: number }) | null;
    stepAcc: number;
    stepInterval: number;
    particles: Particle[];
    shakeTime: number;
    hitstopTime: number;
    eatenCount: number;
  }>({
    snake: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ],
    dir: { x: 1, y: 0 },
    dirQueue: [],
    food: { x: 15, y: 10 },
    bonusFood: null,
    stepAcc: 0,
    stepInterval: BASE_STEP_MS / 1000,
    particles: [],
    shakeTime: 0,
    hitstopTime: 0,
    eatenCount: 0,
  });

  const spawnFreeCell = (occupied: Point[]): Point => {
    const free: Point[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      for (let y = 0; y < GRID_SIZE; y++) {
        if (!occupied.some((p) => p.x === x && p.y === y)) {
          free.push({ x, y });
        }
      }
    }
    if (free.length === 0) return { x: 0, y: 0 };
    return free[Math.floor(Math.random() * free.length)];
  };

  const spawnBurst = (gx: number, gy: number, color: string, count = 14) => {
    const list = simRef.current.particles;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 1.8 + Math.random() * 4.2;
      list.push({
        x: gx + 0.5,
        y: gy + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.42 + Math.random() * 0.18,
        maxLife: 0.6,
        color,
        size: 2.5 + Math.random() * 2.5,
      });
    }
  };

  const resetSimulation = useCallback(() => {
    const initialSnake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    simRef.current = {
      snake: initialSnake,
      dir: { x: 1, y: 0 },
      dirQueue: [],
      food: spawnFreeCell(initialSnake),
      bonusFood: null,
      stepAcc: 0,
      stepInterval: BASE_STEP_MS / 1000,
      particles: [],
      shakeTime: 0,
      hitstopTime: 0,
      eatenCount: 0,
    };
    scoreRef.current = 0;
    setScore(0);
    setIsNewRecord(false);
  }, []);

  const startGame = useCallback(() => {
    soundEngine.playClick();
    resetSimulation();
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [resetSimulation]);

  const togglePause = useCallback(() => {
    if (stateRef.current === 'PLAYING') {
      soundEngine.playClick();
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      soundEngine.playClick();
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const queueDirection = useCallback((next: Point) => {
    if (stateRef.current !== 'PLAYING') return;
    const sim = simRef.current;
    const lastPlanned = sim.dirQueue.length > 0 ? sim.dirQueue[sim.dirQueue.length - 1] : sim.dir;
    if (next.x === -lastPlanned.x && next.y === -lastPlanned.y) return;
    if (next.x === lastPlanned.x && next.y === lastPlanned.y) return;
    if (sim.dirQueue.length < 2) {
      sim.dirQueue.push(next);
    }
  }, []);

  // Kontrol Keyboard (Panah, WASD, Spasi, Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') queueDirection({ x: 0, y: -1 });
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') queueDirection({ x: 0, y: 1 });
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') queueDirection({ x: -1, y: 0 });
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') queueDirection({ x: 1, y: 0 });
      else if (e.key === ' ' || e.key === 'Enter') {
        if (stateRef.current === 'TITLE_MENU' || stateRef.current === 'GAME_OVER') {
          startGame();
        } else if (e.key === ' ') {
          togglePause();
        }
      } else if (e.key === 'Escape') {
        if (stateRef.current === 'PLAYING' || stateRef.current === 'PAUSED') {
          togglePause();
        }
      }
    };

    const onBlur = () => {
      if (stateRef.current === 'PLAYING') {
        stateRef.current = 'PAUSED';
        setGameState('PAUSED');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onBlur);
    };
  }, [queueDirection, startGame, togglePause]);

  // Game Loop 60fps terisolasi pada <canvas>
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const finishGame = async () => {
      soundEngine.playGameOver();
      simRef.current.shakeTime = 0.25;
      simRef.current.hitstopTime = 0.05;
      stateRef.current = 'GAME_OVER';
      setGameState('GAME_OVER');
      const result = await recordGameScore('snake', scoreRef.current);
      setIsNewRecord(result.isNewRecord && scoreRef.current > 0);
    };

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;

      if (sim.shakeTime > 0) {
        sim.shakeTime = Math.max(0, sim.shakeTime - dt);
      }

      // Update partikel
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          sim.particles.splice(i, 1);
        }
      }

      if (stateRef.current !== 'PLAYING') return;

      if (sim.hitstopTime > 0) {
        sim.hitstopTime = Math.max(0, sim.hitstopTime - dt);
        return;
      }

      if (sim.bonusFood) {
        sim.bonusFood.ttl -= dt;
        if (sim.bonusFood.ttl <= 0) {
          sim.bonusFood = null;
        }
      }

      sim.stepAcc += dt;
      while (sim.stepAcc >= sim.stepInterval) {
        sim.stepAcc -= sim.stepInterval;

        if (sim.dirQueue.length > 0) {
          sim.dir = sim.dirQueue.shift()!;
        }

        const head = sim.snake[0];
        const nextHead: Point = {
          x: head.x + sim.dir.x,
          y: head.y + sim.dir.y,
        };

        // Cek tabrakan dinding
        if (nextHead.x < 0 || nextHead.x >= GRID_SIZE || nextHead.y < 0 || nextHead.y >= GRID_SIZE) {
          spawnBurst(head.x, head.y, '#F43F5E', 18);
          void finishGame();
          return;
        }

        // Cek tabrakan badan
        const hitsBody = sim.snake.some((seg, idx) => idx < sim.snake.length - 1 && seg.x === nextHead.x && seg.y === nextHead.y);
        if (hitsBody) {
          spawnBurst(nextHead.x, nextHead.y, '#F43F5E', 18);
          void finishGame();
          return;
        }

        const ateFood = nextHead.x === sim.food.x && nextHead.y === sim.food.y;
        const ateBonus = sim.bonusFood && nextHead.x === sim.bonusFood.x && nextHead.y === sim.bonusFood.y;

        sim.snake.unshift(nextHead);

        if (ateFood) {
          soundEngine.playEat();
          scoreRef.current += 10;
          sim.eatenCount += 1;
          setScore(scoreRef.current);
          spawnBurst(nextHead.x, nextHead.y, '#10B981', 14);

          const occupied = sim.bonusFood ? [...sim.snake, sim.bonusFood] : sim.snake;
          sim.food = spawnFreeCell(occupied);

          // Percepat bertahap seiring panjang ular
          const nextMs = Math.max(MIN_STEP_MS, BASE_STEP_MS - sim.eatenCount * 2.2);
          sim.stepInterval = nextMs / 1000;

          if (sim.eatenCount % 5 === 0 && !sim.bonusFood) {
            const bPos = spawnFreeCell([...sim.snake, sim.food]);
            sim.bonusFood = { ...bPos, ttl: 6.5 };
          }
        } else if (ateBonus) {
          soundEngine.playBonus();
          scoreRef.current += 30;
          setScore(scoreRef.current);
          spawnBurst(nextHead.x, nextHead.y, '#F59E0B', 20);
          sim.bonusFood = null;
        } else {
          sim.snake.pop();
        }
      }
    };

    const renderCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sim = simRef.current;
      const size = canvas.width;
      const cell = size / GRID_SIZE;

      ctx.save();
      if (sim.shakeTime > 0) {
        const mag = (sim.shakeTime / 0.25) * 6;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // Latar Arena Gelap Slate
      ctx.fillStyle = '#0D131F';
      ctx.fillRect(0, 0, size, size);

      // Garis Grid Halus
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let i = 1; i < GRID_SIZE; i++) {
        const pos = Math.round(i * cell) + 0.5;
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, size);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(size, pos);
        ctx.stroke();
      }

      // Apel Rubi Utama
      const fx = (sim.food.x + 0.5) * cell;
      const fy = (sim.food.y + 0.5) * cell;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.ellipse(fx + cell * 0.08, fy - cell * 0.34, cell * 0.12, cell * 0.07, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Bintang Emas Bonus
      if (sim.bonusFood) {
        const bx = (sim.bonusFood.x + 0.5) * cell;
        const by = (sim.bonusFood.y + 0.5) * cell;
        const pulse = 0.85 + Math.sin(performance.now() * 0.01) * 0.15;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.beginPath();
        ctx.arc(bx, by, cell * 0.5 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(bx, by, cell * 0.34 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Segmen Tubuh Ular
      for (let i = sim.snake.length - 1; i >= 0; i--) {
        const seg = sim.snake[i];
        const isHead = i === 0;
        const pad = isHead ? 1.5 : 2.5;
        const x = seg.x * cell + pad;
        const y = seg.y * cell + pad;
        const w = cell - pad * 2;
        const r = isHead ? 6 : 4;

        ctx.fillStyle = isHead ? '#34D399' : i % 2 === 0 ? '#10B981' : '#059669';
        ctx.beginPath();
        ctx.roundRect(x, y, w, w, r);
        ctx.fill();

        if (isHead) {
          ctx.fillStyle = '#062016';
          const eyeOffsetX = sim.dir.x !== 0 ? (sim.dir.x > 0 ? w * 0.65 : w * 0.25) : w * 0.3;
          const eyeOffsetY = sim.dir.y !== 0 ? (sim.dir.y > 0 ? w * 0.65 : w * 0.25) : w * 0.3;
          const eye2X = sim.dir.x !== 0 ? eyeOffsetX : w * 0.7;
          const eye2Y = sim.dir.y !== 0 ? eyeOffsetY : w * 0.7;
          ctx.beginPath();
          ctx.arc(x + eyeOffsetX, y + eyeOffsetY, 2.2, 0, Math.PI * 2);
          ctx.arc(x + eye2X, y + eye2Y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Partikel Ledakan
      for (const p of sim.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * cell, p.y * cell, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      stepSimulation(dt);
      renderCanvas();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [recordGameScore]);

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4">
      {/* HUD Skor */}
      <div className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#131A26] border border-white/10">
        <div className="flex items-center gap-5">
          <div>
            <span className="block text-[11px] text-slate-400">Skor Saat Ini</span>
            <span className="font-mono-num text-xl font-bold text-emerald-400">{score}</span>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div>
            <span className="block text-[11px] text-slate-400">Skor Tertinggi</span>
            <span className="font-mono-num text-xl font-bold text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 shrink-0" />
              {Math.max(bestScore, score)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A2333] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {gameState === 'PAUSED' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{gameState === 'PAUSED' ? 'Lanjut' : 'Jeda'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1A2333] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ulang</span>
          </button>
        </div>
      </div>

      {/* Kanvas Arena Permainan */}
      <div className="relative w-full max-w-[460px] aspect-square rounded-2xl overflow-hidden border border-white/12 bg-[#0D131F] shadow-2xl">
        <canvas ref={canvasRef} width={460} height={460} className="w-full h-full block" />

        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#0B0F17]/88 flex flex-col items-center justify-center p-6 text-center gap-4">
            <h3 className="font-display text-2xl font-bold text-white">Snake Klasik</h3>
            <p className="text-sm text-slate-300 max-w-xs leading-relaxed">
              Makan apel rubi (+10) dan bintang emas (+30) untuk memperpanjang ular. Jangan menabrak dinding atau tubuh sendiri.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              Mulai Bermain
            </button>
            <p className="text-xs text-slate-400">Panah / WASD Bergerak · Spasi Jeda</p>
          </div>
        )}

        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#0B0F17]/82 flex flex-col items-center justify-center p-6 text-center gap-4">
            <h3 className="font-display text-2xl font-bold text-white">Permainan Dijeda</h3>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePause}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                Lanjutkan
              </button>
              <button
                type="button"
                onClick={startGame}
                className="px-5 py-2.5 rounded-xl bg-[#1A2333] hover:bg-white/15 text-white font-semibold text-sm border border-white/10 transition-colors cursor-pointer"
              >
                Main Ulang
              </button>
            </div>
          </div>
        )}

        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#0B0F17]/90 flex flex-col items-center justify-center p-6 text-center gap-3">
            <span className="text-xs font-semibold text-rose-400">Permainan Selesai</span>
            <h3 className="font-display text-2xl font-bold text-white">
              Skor Akhir: <span className="font-mono-num text-emerald-400">{score}</span>
            </h3>
            {isNewRecord && (
              <p className="text-xs font-semibold text-amber-400">Rekor Baru Tercatat!</p>
            )}
            <button
              type="button"
              onClick={startGame}
              className="mt-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              Main Lagi
            </button>
          </div>
        )}
      </div>

      {/* Kontrol Sentuh D-Pad untuk Mobile */}
      <div className="grid grid-cols-3 gap-2 sm:hidden" aria-label="Kontrol Arah Sentuh">
        <div />
        <button
          type="button"
          onClick={() => queueDirection({ x: 0, y: -1 })}
          aria-label="Atas"
          className="w-12 h-12 rounded-xl bg-[#131A26] border border-white/12 flex items-center justify-center text-white active:bg-emerald-500/30"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => queueDirection({ x: -1, y: 0 })}
          aria-label="Kiri"
          className="w-12 h-12 rounded-xl bg-[#131A26] border border-white/12 flex items-center justify-center text-white active:bg-emerald-500/30"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => queueDirection({ x: 0, y: 1 })}
          aria-label="Bawah"
          className="w-12 h-12 rounded-xl bg-[#131A26] border border-white/12 flex items-center justify-center text-white active:bg-emerald-500/30"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => queueDirection({ x: 1, y: 0 })}
          aria-label="Kanan"
          className="w-12 h-12 rounded-xl bg-[#131A26] border border-white/12 flex items-center justify-center text-white active:bg-emerald-500/30"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
