-- SafeBox : avis et propositions d'amélioration des utilisateurs.
-- À exécuter dans Supabase > SQL Editor, après 0008.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  user_email text not null default '',
  category text not null default 'idea' check (category in ('idea', 'bug', 'other')),
  message text not null check (char_length(message) between 3 and 1500),
  status text not null default 'open' check (status in ('open', 'planned', 'done', 'declined')),
  seen_at timestamptz,          -- renseigné quand l'administrateur a vu l'avis
  admin_reply text check (admin_reply is null or char_length(admin_reply) <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists feedback_user_idx on public.feedback (user_id, created_at desc);
create index if not exists feedback_created_idx on public.feedback (created_at desc);
alter table public.feedback enable row level security;

-- Chacun lit et crée ses propres avis ; la modération passe par le serveur (clé secrète).
drop policy if exists feedback_select_own on public.feedback;
create policy feedback_select_own on public.feedback for select to authenticated using (user_id = auth.uid());
drop policy if exists feedback_insert_own on public.feedback;
create policy feedback_insert_own on public.feedback for insert to authenticated
  with check (user_id = auth.uid() and seen_at is null and admin_reply is null and status = 'open');
