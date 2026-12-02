-- Jalankan script ini di SQL Editor proyek Supabase Anda (supabase.com)

-- 1. Tabel Profil Pemain (opsional untuk referensi profil)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 512),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profil dapat dilihat sendiri" on public.profiles;
create policy "Profil dapat dilihat sendiri"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Pengguna dapat membuat profil sendiri" on public.profiles;
create policy "Pengguna dapat membuat profil sendiri"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Pengguna dapat mengubah profil sendiri" on public.profiles;
create policy "Pengguna dapat mengubah profil sendiri"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Tabel Skor Game & Papan Peringkat Online (tanpa PII email)
create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 512),
  game_id text not null check (game_id in ('snake', 'memory', 'whack', 'tictactoe')),
  high_score integer not null default 0 check (high_score >= 0 and high_score <= 1000000),
  games_played integer not null default 1 check (games_played >= 1 and games_played <= 1000000),
  updated_at timestamptz not null default now(),
  unique (user_id, game_id)
);

create index if not exists idx_game_scores_game_high
  on public.game_scores (game_id, high_score desc);

alter table public.game_scores enable row level security;

drop policy if exists "Papan peringkat online dapat dibaca publik" on public.game_scores;
create policy "Papan peringkat online dapat dibaca publik"
  on public.game_scores for select
  using (true);

drop policy if exists "Pemain hanya dapat menyimpan skor milik sendiri" on public.game_scores;
create policy "Pemain hanya dapat menyimpan skor milik sendiri"
  on public.game_scores for insert
  with check (auth.uid() = user_id);

drop policy if exists "Pemain hanya dapat memperbarui skor milik sendiri" on public.game_scores;
create policy "Pemain hanya dapat memperbarui skor milik sendiri"
  on public.game_scores for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Aktifkan pembaruan Realtime pada tabel game_scores
alter publication supabase_realtime add table public.game_scores;
