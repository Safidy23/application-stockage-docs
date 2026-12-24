-- SafeBox : amis, groupes de discussion et abonnés du développeur.
-- À exécuter dans Supabase > SQL Editor, après 0004.

-- Amitiés : une ligne par paire, "pending" jusqu'à l'acceptation. Écritures via le serveur.
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee_idx on public.friendships (addressee_id);
alter table public.friendships enable row level security;
drop policy if exists friendships_select_own on public.friendships;
create policy friendships_select_own on public.friendships
  for select to authenticated using (auth.uid() in (requester_id, addressee_id));

-- Groupes
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);
create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_label text not null default '',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists group_messages_group_idx on public.group_messages (group_id, created_at desc);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_messages enable row level security;

drop policy if exists group_members_select_own on public.group_members;
create policy group_members_select_own on public.group_members
  for select to authenticated using (user_id = auth.uid());

drop policy if exists groups_select_member on public.groups;
create policy groups_select_member on public.groups
  for select to authenticated using (
    exists (select 1 from public.group_members m where m.group_id = groups.id and m.user_id = auth.uid()));

drop policy if exists group_messages_select_member on public.group_messages;
create policy group_messages_select_member on public.group_messages
  for select to authenticated using (
    exists (select 1 from public.group_members m where m.group_id = group_messages.group_id and m.user_id = auth.uid()));

-- Abonnés du développeur (le cœur du pied de page) : chacun gère le sien.
create table if not exists public.dev_follows (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.dev_follows enable row level security;
drop policy if exists dev_follows_select_own on public.dev_follows;
create policy dev_follows_select_own on public.dev_follows for select to authenticated using (user_id = auth.uid());
drop policy if exists dev_follows_insert_own on public.dev_follows;
create policy dev_follows_insert_own on public.dev_follows for insert to authenticated with check (user_id = auth.uid());
drop policy if exists dev_follows_delete_own on public.dev_follows;
create policy dev_follows_delete_own on public.dev_follows for delete to authenticated using (user_id = auth.uid());

-- Temps réel
do $$
declare t text;
begin
  foreach t in array array['friendships', 'group_members', 'group_messages'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
