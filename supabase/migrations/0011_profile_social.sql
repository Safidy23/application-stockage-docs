-- SafeBox : réactions, commentaires et partages sur la photo de profil.
-- À exécuter dans Supabase > SQL Editor, après 0010.
create table if not exists public.profile_reactions (
  profile_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (profile_id, user_id)
);
create table if not exists public.profile_comments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_label text not null default '',
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists profile_comments_idx on public.profile_comments (profile_id, created_at desc);
create table if not exists public.profile_shares (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references auth.users(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists profile_shares_idx on public.profile_shares (profile_id);

-- Lecture réservée aux personnes connectées ; toutes les écritures passent par le serveur.
alter table public.profile_reactions enable row level security;
alter table public.profile_comments enable row level security;
alter table public.profile_shares enable row level security;
drop policy if exists profile_reactions_select on public.profile_reactions;
create policy profile_reactions_select on public.profile_reactions for select to authenticated using (true);
drop policy if exists profile_comments_select on public.profile_comments;
create policy profile_comments_select on public.profile_comments for select to authenticated using (true);
drop policy if exists profile_shares_select on public.profile_shares;
create policy profile_shares_select on public.profile_shares for select to authenticated using (true);
