-- SafeBox : réponses, transferts, modification, suppression et réactions sur les messages.
-- À exécuter dans Supabase > SQL Editor, après 0009.

-- Messages directs
alter table public.messages
  add column if not exists reply_to uuid references public.messages(id) on delete set null,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists forwarded boolean not null default false;

-- Messages de groupe (un message supprimé garde une ligne vide : on assouplit la contrainte de taille)
alter table public.group_messages
  add column if not exists reply_to uuid references public.group_messages(id) on delete set null,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists forwarded boolean not null default false;
alter table public.group_messages drop constraint if exists group_messages_body_check;
alter table public.group_messages add constraint group_messages_body_check check (char_length(body) <= 2000);

-- Réactions (une par personne et par message, comme sur Messenger)
create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create table if not exists public.group_message_reactions (
  message_id uuid not null references public.group_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.message_reactions enable row level security;
alter table public.group_message_reactions enable row level security;

-- Lecture : participants de la conversation / membres du groupe. Les écritures passent par le serveur.
drop policy if exists message_reactions_select on public.message_reactions;
create policy message_reactions_select on public.message_reactions for select to authenticated using (
  exists (select 1 from public.messages m where m.id = message_id and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())));
drop policy if exists group_message_reactions_select on public.group_message_reactions;
create policy group_message_reactions_select on public.group_message_reactions for select to authenticated using (
  exists (select 1 from public.group_messages g join public.group_members gm on gm.group_id = g.group_id
          where g.id = message_id and gm.user_id = auth.uid()));

-- Temps réel
do $$
declare t text;
begin
  foreach t in array array['message_reactions', 'group_message_reactions'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
