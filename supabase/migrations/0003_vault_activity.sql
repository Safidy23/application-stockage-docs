-- SafeBox : coffre-fort et historique d'activité personnel.
-- À exécuter dans Supabase > SQL Editor, après 0001 et 0002.

-- Fichiers placés dans le coffre-fort (masqués des listes normales).
alter table public.files add column if not exists is_vault boolean not null default false;

-- Code secret du coffre : haché côté serveur (jamais en clair), avec limitation des tentatives.
-- RLS activée sans aucune politique : seule la clé serveur peut lire/écrire cette table.
create table if not exists public.vault_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  salt text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.vault_settings enable row level security;

-- Chaque utilisateur peut lire son propre historique d'activité.
drop policy if exists activity_select_own on public.activity_logs;
create policy activity_select_own on public.activity_logs
  for select to authenticated using (actor_id = auth.uid());
