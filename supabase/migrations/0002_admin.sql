-- SafeBox : paramètres du site (maintenance) et journal d'activité.
-- À exécuter dans Supabase > SQL Editor, après 0001_init.sql.

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;

-- Lecture publique de l'état de maintenance uniquement (nécessaire pour afficher la page).
drop policy if exists site_settings_read_maintenance on public.site_settings;
create policy site_settings_read_maintenance on public.site_settings
  for select to anon, authenticated using (key = 'maintenance');
-- Aucune politique d'écriture : seule la clé serveur (administration) peut modifier.

insert into public.site_settings (key, value)
values ('maintenance', '{"enabled": false, "message": ""}')
on conflict (key) do nothing;

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null check (char_length(action) <= 60),
  target text check (char_length(target) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists activity_logs_created_idx on public.activity_logs (created_at desc);
alter table public.activity_logs enable row level security;

-- Un utilisateur connecté peut seulement écrire ses propres événements ; personne ne peut les lire
-- côté navigateur (lecture réservée à l'administration, via la clé serveur).
drop policy if exists activity_insert_own on public.activity_logs;
create policy activity_insert_own on public.activity_logs
  for insert to authenticated with check (actor_id = auth.uid());
