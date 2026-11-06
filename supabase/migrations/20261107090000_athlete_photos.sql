-- Athlete photos from Wikimedia Commons (decided by Luca, 06/11/2026): found on
-- Wikidata through the FIS competitor ID (P2772 → image P18), cropped square and
-- stored in Supabase Storage, with author, license and the Commons file page.
-- No photos from FIS or other sources.

alter table public.athletes
  -- Object in the storage bucket "athlete-photos" (null: show the initials).
  add column photo_path text,
  -- Commons file name, e.g. "Hirscher-001.jpg".
  add column photo_file text,
  add column photo_author text,
  add column photo_license text,
  add column photo_license_url text,
  -- Commons file page (shown in the credits).
  add column photo_page_url text,
  -- auto: the weekly import keeps it in line with Wikidata; manual: chosen by the
  -- admin from Commons, left alone; none: removed by the admin, never re-added.
  add column photo_mode text not null default 'auto' check (photo_mode in ('auto', 'manual', 'none')),
  add column photo_updated_at timestamptz;

-- Public bucket: anyone can see the photos by their URL; only admins (and the
-- server, with the secret key) can add, replace or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('athlete-photos', 'athlete-photos', true, 524288, array['image/jpeg'])
on conflict (id) do nothing;

-- Admin write policies on the bucket: next migration (kept separate on purpose).
