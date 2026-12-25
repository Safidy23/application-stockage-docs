-- SafeBox : options avancées des liens de partage (mot de passe, limites).
-- À exécuter dans Supabase > SQL Editor, après 0006.
alter table public.share_links
  add column if not exists password_hash text,
  add column if not exists password_salt text,
  add column if not exists max_downloads integer check (max_downloads between 1 and 1000),
  add column if not exists max_views integer check (max_views between 1 and 1000),
  add column if not exists download_count integer not null default 0,
  add column if not exists view_count integer not null default 0,
  add column if not exists failed_attempts integer not null default 0,
  add column if not exists locked_until timestamptz;
