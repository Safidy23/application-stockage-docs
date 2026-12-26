-- SafeBox : réponses et réactions sur les commentaires de la photo de profil.
-- À exécuter dans Supabase > SQL Editor, après 0011.
alter table public.profile_comments
  add column if not exists parent_id uuid references public.profile_comments(id) on delete cascade;
create index if not exists profile_comments_parent_idx on public.profile_comments (parent_id);

create table if not exists public.profile_comment_reactions (
  comment_id uuid not null references public.profile_comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
alter table public.profile_comment_reactions enable row level security;
drop policy if exists profile_comment_reactions_select on public.profile_comment_reactions;
create policy profile_comment_reactions_select on public.profile_comment_reactions for select to authenticated using (true);
