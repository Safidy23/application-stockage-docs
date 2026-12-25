-- SafeBox : abonnés à la newsletter (annonces des nouvelles fonctionnalités).
-- À exécuter dans Supabase > SQL Editor, après 0007.
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  user_id uuid references auth.users(id) on delete set null,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  confirmed boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists newsletter_email_idx on public.newsletter_subscribers (lower(email));
-- Réservé au serveur : RLS activée sans aucune politique.
alter table public.newsletter_subscribers enable row level security;
