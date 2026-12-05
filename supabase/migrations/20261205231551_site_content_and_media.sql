-- Contenus éditables du site : textes (site_content) et images ordonnables (site_media).
-- Additive : aucune table, aucun bucket ni aucune politique existants ne sont modifiés.
-- Tant que ces tables sont vides, le site affiche les textes et images du dépôt.

create table if not exists public.site_content (
  page text primary key check (page ~ '^[a-z0-9-]{1,40}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table if not exists public.site_media (
  id uuid primary key default gen_random_uuid(),
  slot text not null check (slot ~ '^[a-z0-9.-]{1,80}$'),
  position integer not null default 0,
  asset_key text check (asset_key is null or asset_key ~ '^[a-zA-Z0-9/._-]{1,200}$'),
  storage_path text check (storage_path is null or storage_path ~ '^[a-z0-9.-]{1,80}/[a-f0-9-]{36}\.webp$'),
  title text not null default '' check (char_length(title) <= 300),
  caption text not null default '' check (char_length(caption) <= 600),
  alt text not null default '' check (char_length(alt) <= 600),
  link_url text check (link_url is null or link_url ~ '^(https?://|/|mailto:)'),
  published boolean not null default true,
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_media_one_source check ((asset_key is null) <> (storage_path is null))
);

create index if not exists site_media_slot_position_idx on public.site_media (slot, position);

alter table public.site_content enable row level security;
alter table public.site_media enable row level security;

-- Lecture publique : le site doit savoir quels emplacements ont été personnalisés,
-- y compris quand toutes leurs images sont masquées. Aucune donnée personnelle ici.
drop policy if exists "site content is public" on public.site_content;
create policy "site content is public" on public.site_content for select using (true);
drop policy if exists "admin manages site content" on public.site_content;
create policy "admin manages site content" on public.site_content for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "site media is public" on public.site_media;
create policy "site media is public" on public.site_media for select using (true);
drop policy if exists "admin manages site media" on public.site_media;
create policy "admin manages site media" on public.site_media for all to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

grant select on public.site_content, public.site_media to anon, authenticated;
grant insert, update, delete on public.site_content, public.site_media to authenticated;

-- Bucket public pour les images envoyées depuis l’admin (WebP produits côté serveur).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 10485760, array['image/webp'])
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'admin uploads site media') then
    create policy "admin uploads site media" on storage.objects for insert to authenticated
      with check (bucket_id = 'site-media' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'admin updates site media') then
    create policy "admin updates site media" on storage.objects for update to authenticated
      using (bucket_id = 'site-media' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'admin deletes site media') then
    create policy "admin deletes site media" on storage.objects for delete to authenticated
      using (bucket_id = 'site-media' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'admin reads site media') then
    create policy "admin reads site media" on storage.objects for select to authenticated
      using (bucket_id = 'site-media' and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
  end if;
end;
$$;
