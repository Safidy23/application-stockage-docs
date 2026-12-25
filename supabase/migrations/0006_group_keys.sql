-- SafeBox : clé d'invitation pour rejoindre un groupe.
-- À exécuter dans Supabase > SQL Editor, après 0005.
alter table public.groups add column if not exists join_key text;
create unique index if not exists groups_join_key_idx on public.groups (join_key) where join_key is not null;
