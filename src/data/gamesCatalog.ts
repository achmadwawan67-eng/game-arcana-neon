import type { GameCatalogItem } from '../types/portal';

export const HERO_BANNER_PATH = '/src/assets/images/arcade_hero_banner_1796193706202.jpg';

export const GAMES_CATALOG: GameCatalogItem[] = [
  {
    id: 'snake',
    title: 'Snake Klasik',
    subtitle: 'Kendalikan ular neon, kumpulkan apel rubi & bintang emas, dan hindari tabrakan dinding maupun tubuh sendiri.',
    category: 'aksi',
    categoryLabel: 'Refleks & Aksi',
    durationHint: '2–5 Menit',
    controlsHint: 'Panah / WASD · Spasi Jeda',
    scoreUnit: 'Poin',
    imagePath: '/src/assets/images/thumb_snake_game_1796193706383.jpg',
    accentColor: 'emerald',
  },
  {
    id: 'memory',
    title: 'Memory Card Match',
    subtitle: 'Balik kartu simbol arcade, temukan seluruh pasangannya secepat mungkin dengan kombinasi beruntun.',
    category: 'memori',
    categoryLabel: 'Asah Otak',
    durationHint: '1–3 Menit',
    controlsHint: 'Klik / Ketuk Kartu',
    scoreUnit: 'Poin',
    imagePath: '/src/assets/images/thumb_memory_game_1796193705830.jpg',
    accentColor: 'sky',
  },
  {
    id: 'whack',
    title: 'Tepuk Tikus Kilat',
    subtitle: 'Uji kecepatan reaksimu selama 30 detik! Tangkap tikus biasa & raja emas, tapi awas jangan sentuh bom.',
    category: 'aksi',
    categoryLabel: 'Refleks & Aksi',
    durationHint: '30 Detik',
    controlsHint: 'Klik / Ketuk atau Tombol 1–9',
    scoreUnit: 'Poin',
    imagePath: '/src/assets/images/thumb_whack_game_1796193705648.jpg',
    accentColor: 'amber',
  },
  {
    id: 'tictactoe',
    title: 'Tic-Tac-Toe Arena',
    subtitle: 'Tantang Bot AI taktis dalam duel 3×3. Pilih level Santai hingga Tak Terkalahkan dan kumpulkan kemenangan beruntun.',
    category: 'strategi',
    categoryLabel: 'Strategi',
    durationHint: '1 Menit',
    controlsHint: 'Klik / Ketuk Kotak',
    scoreUnit: 'Menang',
    imagePath: '/src/assets/images/thumb_tictactoe_game_1796193706444.jpg',
    accentColor: 'rose',
  },
];
