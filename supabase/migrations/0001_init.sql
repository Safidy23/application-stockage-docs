-- SafeBox : schéma initial (fichiers + partage), RLS et bucket privé.
-- À exécuter dans Supabase > SQL Editor.

create table public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  file_type text,
  category text not null default 'other'
    check (category in ('pdf','word','excel','powerpoint','image','video','audio','archive','other')),
  file_size bigint not null check (file_size >= 0 and file_size <= 52428800),
  storage_path text not null unique,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- le chemin doit commencer par l'identifiant du propriétaire
  constraint files_path_owner check (storage_path like user_id::text || '/%')
);
create index files_user_idx on public.files (user_id, created_at desc);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  file_id uuid not null references public.files(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index share_links_user_idx on public.share_links (user_id, created_at desc);

alter table public.files enable row level security;
alter table public.share_links enable row level security;

create policy files_select on public.files for select using (user_id = auth.uid());
create policy files_insert on public.files for insert with check (user_id = auth.uid());
create policy files_update on public.files for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy files_delete on public.files for delete using (user_id = auth.uid());

create policy shares_select on public.share_links for select using (user_id = auth.uid());
create policy shares_insert on public.share_links for insert with check (
  user_id = auth.uid()
  and exists (select 1 from public.files f where f.id = file_id and f.user_id = auth.uid())
);
create policy shares_update on public.share_links for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy shares_delete on public.share_links for delete using (user_id = auth.uid());

-- Bucket privé, 50 Mo max par fichier (limite de l'offre gratuite)
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 52428800)
on conflict (id) do nothing;

create policy "files_storage_select" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files_storage_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files_storage_update" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "files_storage_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);
