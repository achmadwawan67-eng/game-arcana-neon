import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Trophy, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { soundEngine } from '../../lib/sound';

// --- Bagian Logika Game: Tic-Tac-Toe Lawan Bot AI ---

type CellValue = 'X' | 'O' | null;
type Difficulty = 'easy' | 'medium' | 'unbeatable';
type RoundOutcome = 'playing' | 'player_win' | 'bot_win' | 'draw';

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function evaluateWinner(board: CellValue[]): { winner: 'X' | 'O' | 'draw' | null; line: number[] | null } {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', line: null };
  }
  return { winner: null, line: null };
}

function minimax(board: CellValue[], depth: number, isMaximizing: boolean): number {
  const { winner } = evaluateWinner(board);
  if (winner === 'O') return 10 - depth;
  if (winner === 'X') return depth - 10;
  if (winner === 'draw') return 0;

  if (isMaximizing) {
    let best = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'O';
        best = Math.max(best, minimax(board, depth + 1, false));
        board[i] = null;
      }
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 9; i++) {
      if (board[i] === null) {
        board[i] = 'X';
        best = Math.min(best, minimax(board, depth + 1, true));
        board[i] = null;
      }
    }
    return best;
  }
}

function pickBotMove(board: CellValue[], difficulty: Difficulty): number {
  const emptyIndices = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (emptyIndices.length === 0) return -1;

  if (difficulty === 'easy') {
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }

  if (difficulty === 'medium' && Math.random() < 0.45) {
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }

  let bestScore = -Infinity;
  let bestMove = emptyIndices[0];
  for (const idx of emptyIndices) {
    const clone = [...board];
    clone[idx] = 'O';
    const score = minimax(clone, 0, false);
    if (score > bestScore) {
      bestScore = score;
      bestMove = idx;
    }
  }
  return bestMove;
}

export function TicTacToeGame() {
  const { highScores, recordGameScore } = useAuth();
  const bestWins = highScores.tictactoe.highScore;

  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [board, setBoard] = useState<CellValue[]>(Array(9).fill(null));
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [outcome, setOutcome] = useState<RoundOutcome>('playing');
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [sessionWins, setSessionWins] = useState(0);
  const [sessionDraws, setSessionDraws] = useState(0);
  const [sessionLosses, setSessionLosses] = useState(0);

  const botTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (botTimeoutRef.current) window.clearTimeout(botTimeoutRef.current);
    };
  }, []);

  const resetRound = useCallback((nextDiff?: Difficulty) => {
    if (botTimeoutRef.current) window.clearTimeout(botTimeoutRef.current);
    soundEngine.playClick();
    if (nextDiff) setDifficulty(nextDiff);
    setBoard(Array(9).fill(null));
    setIsPlayerTurn(true);
    setOutcome('playing');
    setWinLine(null);
  }, []);

  const handleCellClick = (index: number) => {
    if (outcome !== 'playing' || !isPlayerTurn || board[index] !== null) return;

    soundEngine.playMove();
    const afterPlayer = [...board];
    afterPlayer[index] = 'X';
    setBoard(afterPlayer);

    const playerEval = evaluateWinner(afterPlayer);
    if (playerEval.winner === 'X') {
      setOutcome('player_win');
      setWinLine(playerEval.line);
      const nextWins = sessionWins + 1;
      setSessionWins(nextWins);
      soundEngine.playWin();
      void recordGameScore('tictactoe', nextWins);
      return;
    }
    if (playerEval.winner === 'draw') {
      setOutcome('draw');
      setSessionDraws((d) => d + 1);
      soundEngine.playClick();
      return;
    }

    setIsPlayerTurn(false);
    botTimeoutRef.current = window.setTimeout(() => {
      const botIdx = pickBotMove(afterPlayer, difficulty);
      if (botIdx === -1) return;

      soundEngine.playFlip();
      const afterBot = [...afterPlayer];
      afterBot[botIdx] = 'O';
      setBoard(afterBot);

      const botEval = evaluateWinner(afterBot);
      if (botEval.winner === 'O') {
        setOutcome('bot_win');
        setWinLine(botEval.line);
        setSessionLosses((l) => l + 1);
        soundEngine.playGameOver();
      } else if (botEval.winner === 'draw') {
        setOutcome('draw');
        setSessionDraws((d) => d + 1);
      } else {
        setIsPlayerTurn(true);
      }
    }, 420);
  };

  const turnLabel =
    outcome === 'player_win'
      ? 'Kamu Menang!'
      : outcome === 'bot_win'
        ? 'Bot AI Menang'
        : outcome === 'draw'
          ? 'Hasil Seri'
          : isPlayerTurn
            ? 'Giliran Kamu (X)'
            : 'Bot Berpikir (O)...';

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4">
      {/* HUD Skor & Tingkat Kesulitan */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#131A26] border border-white/10">
        <div className="flex items-center gap-4 sm:gap-5">
          <div>
            <span className="block text-[11px] text-slate-400">Menang</span>
            <span className="font-mono-num text-lg font-bold text-sky-400">{sessionWins}</span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Seri</span>
            <span className="font-mono-num text-lg font-bold text-slate-300">{sessionDraws}</span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Kalah</span>
            <span className="font-mono-num text-lg font-bold text-rose-400">{sessionLosses}</span>
          </div>
          <div className="hidden sm:block h-7 w-px bg-white/10" />
          <div className="hidden sm:block">
            <span className="block text-[11px] text-slate-400">Rekor Menang</span>
            <span className="font-mono-num text-lg font-bold text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              {Math.max(bestWins, sessionWins)}
            </span>
          </div>
        </div>

        {/* Pilihan Level Bot */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-white/10">
          {(
            [
              { id: 'easy', label: 'Santai' },
              { id: 'medium', label: 'Menantang' },
              { id: 'unbeatable', label: 'Pro' },
            ] as const
          ).map((lvl) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => resetRound(lvl.id)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                difficulty === lvl.id ? 'bg-rose-500 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {lvl.label}
            </button>
          ))}
        </div>
      </div>

      {/* Papan Duel 3x3 */}
      <div className="w-full max-w-[420px] rounded-2xl bg-[#131A26] border border-white/10 p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            {isPlayerTurn || outcome === 'player_win' ? (
              <User className="w-4 h-4 text-sky-400" />
            ) : (
              <Bot className="w-4 h-4 text-rose-400" />
            )}
            <span>{turnLabel}</span>
          </div>
          <button
            type="button"
            onClick={() => resetRound()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2333] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ronde Baru</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {board.map((cell, idx) => {
            const isWinCell = winLine?.includes(idx) ?? false;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleCellClick(idx)}
                disabled={cell !== null || outcome !== 'playing' || !isPlayerTurn}
                aria-label={`Kotak ${idx + 1}${cell ? `: ${cell}` : ''}`}
                className={`aspect-square rounded-xl border flex items-center justify-center transition-all duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isWinCell
                    ? outcome === 'player_win'
                      ? 'bg-sky-500/20 border-sky-400'
                      : 'bg-rose-500/20 border-rose-400'
                    : 'bg-[#0B0F17] border-white/10 hover:border-white/25'
                }`}
              >
                {cell === 'X' && (
                  <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                    <path
                      d="M13 13L35 35M35 13L13 35"
                      stroke="#38BDF8"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
                {cell === 'O' && (
                  <svg width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                    <circle cx="24" cy="24" r="12" stroke="#F43F5E" strokeWidth="5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>

        {outcome !== 'playing' && (
          <div className="pt-2 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              {outcome === 'player_win'
                ? 'Strategi hebat! Kemenangan tercatat.'
                : outcome === 'bot_win'
                  ? 'Bot berhasil membaca langkahmu.'
                  : 'Pertandingan seimbang.'}
            </span>
            <button
              type="button"
              onClick={() => resetRound()}
              className="px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs transition-colors cursor-pointer shrink-0"
            >
              Main Lagi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
