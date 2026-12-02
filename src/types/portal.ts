export type GameId = 'snake' | 'memory' | 'whack' | 'tictactoe';

export type GameCategory = 'semua' | 'aksi' | 'memori' | 'strategi';

export interface PortalUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  authProvider: 'google' | 'password';
  isCloudSynced: boolean;
}

export interface GameScoreEntry {
  highScore: number;
  gamesPlayed: number;
  updatedAt: number;
}

export type HighScoresMap = Record<GameId, GameScoreEntry>;

export interface GameCatalogItem {
  id: GameId;
  title: string;
  subtitle: string;
  category: Exclude<GameCategory, 'semua'>;
  categoryLabel: string;
  durationHint: string;
  controlsHint: string;
  scoreUnit: string;
  imagePath: string;
  accentColor: 'emerald' | 'amber' | 'sky' | 'rose';
}

export interface GlobalLeaderboardEntry {
  id: string;
  userId: string;
  displayName: string;
  photoURL?: string;
  gameId: GameId;
  highScore: number;
}

