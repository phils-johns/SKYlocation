begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user',
  is_active boolean not null default false
);

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists "Users can read their own SKY-location profile" on public.profiles;
create policy "Users can read their own SKY-location profile"
on public.profiles
for select to authenticated
using (id = auth.uid());

create or replace function public.is_sky_location_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and is_active = true
  );
$$;

revoke all on function public.is_sky_location_admin() from public;
grant execute on function public.is_sky_location_admin() to authenticated;

create table if not exists public.sky_location_listings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 100),
  description text not null check (char_length(trim(description)) between 10 and 1200),
  location text not null check (char_length(trim(location)) between 2 and 120),
  listing_type text not null default 'property' check (listing_type in ('property', 'room', 'car')),
  rental_period text not null default 'month' check (rental_period in ('hour', 'day', 'month')),
  price_fcfa integer not null check (price_fcfa > 0),
  image_url text not null,
  image_path text not null unique,
  is_published boolean not null default true,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.sky_location_listings
  add column if not exists listing_type text not null default 'property'
    check (listing_type in ('property', 'room', 'car'));

alter table public.sky_location_listings
  add column if not exists rental_period text not null default 'month'
    check (rental_period in ('hour', 'day', 'month'));

alter table public.sky_location_listings
  add column if not exists is_available boolean not null default true;

create index if not exists sky_location_listings_published_created_idx
  on public.sky_location_listings (is_published, created_at desc);

alter table public.sky_location_listings enable row level security;

drop policy if exists "SKY-location published listings are public" on public.sky_location_listings;
create policy "SKY-location published listings are public"
on public.sky_location_listings
for select to anon, authenticated
using (is_published);

drop policy if exists "SKY-location admins read all listings" on public.sky_location_listings;
create policy "SKY-location admins read all listings"
on public.sky_location_listings
for select to authenticated
using (public.is_sky_location_admin());

drop policy if exists "SKY-location admins manage listings" on public.sky_location_listings;
create policy "SKY-location admins manage listings"
on public.sky_location_listings
for all to authenticated
using (public.is_sky_location_admin())
with check (public.is_sky_location_admin());

grant select on public.sky_location_listings to anon, authenticated;
grant insert, update, delete on public.sky_location_listings to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sky-location-listings',
  'sky-location-listings',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "SKY-location listing images are public" on storage.objects;
create policy "SKY-location listing images are public"
on storage.objects
for select to anon, authenticated
using (bucket_id = 'sky-location-listings');

drop policy if exists "SKY-location admins upload listing images" on storage.objects;
create policy "SKY-location admins upload listing images"
on storage.objects
for insert to authenticated
with check (bucket_id = 'sky-location-listings' and public.is_sky_location_admin());

drop policy if exists "SKY-location admins delete listing images" on storage.objects;
create policy "SKY-location admins delete listing images"
on storage.objects
for delete to authenticated
using (bucket_id = 'sky-location-listings' and public.is_sky_location_admin());

commit;
