-- SafeBox : échanges entre utilisateurs (messages et transferts de documents chiffrés).
-- À exécuter dans Supabase > SQL Editor, après 0003.

-- Annuaire minimal : sert uniquement à retrouver un utilisateur par son e-mail exact.
-- RLS activée sans politique : lisible uniquement par le serveur (clé secrète).
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
create index if not exists profiles_email_idx on public.profiles (lower(email));
alter table public.profiles enable row level security;

create or replace function public.handle_user_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;

drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email after insert or update of email on auth.users
  for each row execute function public.handle_user_email();

insert into public.profiles (id, email)
select id, email from auth.users where email is not null
on conflict (id) do nothing;

-- Messages directs. Les écritures passent par le serveur ; chacun ne lit que les siens.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  sender_label text not null default '',
  body text not null default '' check (char_length(body) <= 2000),
  transfer_id uuid,
  attach_name text,
  attach_size bigint,
  attach_category text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists messages_recipient_idx on public.messages (recipient_id, created_at desc);
create index if not exists messages_sender_idx on public.messages (sender_id, created_at desc);
alter table public.messages enable row level security;

drop policy if exists messages_select_own on public.messages;
create policy messages_select_own on public.messages
  for select to authenticated using (auth.uid() = sender_id or auth.uid() = recipient_id);

-- Transferts : copie chiffrée (AES-256-GCM) d'un document. La clé du fichier est elle-même
-- chiffrée avec une clé serveur. Table et bucket réservés au serveur (aucune politique).
create table if not exists public.transfers (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  file_size bigint not null,
  category text not null default 'other',
  storage_path text not null,
  wrapped_key text not null,
  created_at timestamptz not null default now()
);
create index if not exists transfers_recipient_idx on public.transfers (recipient_id);
alter table public.transfers enable row level security;

insert into storage.buckets (id, name, public, file_size_limit)
values ('transfers', 'transfers', false, 26214400)
on conflict (id) do nothing;

-- Temps réel : les nouveaux messages sont poussés aux deux participants.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime'
                 and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
