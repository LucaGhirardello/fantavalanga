-- SPEC 5b, A8 (16/11/2026): the team photo replaces the crests.
--   * teams.foto_url: public address of the photo in the bucket "foto-squadre"
--     (null: the app shows a coloured circle with the team's initials);
--   * bucket "foto-squadre": public reading; each owner uploads and removes only
--     the files in the folder of their own team ("<team id>/<file>").
-- The app makes the photo square and 512×512 before uploading (limit 2 MB).
-- The crest column stays (unused): dropping it would delete data for nothing.

alter table public.teams
  add column foto_url text
  check (
    foto_url ~ '^https://[A-Za-z0-9.-]+/storage/v1/object/public/foto-squadre/[0-9]+/[A-Za-z0-9._-]{1,80}$'
    and position('/foto-squadre/' || id || '/' in foto_url) > 0
  );

comment on column public.teams.foto_url is 'Team photo (A8): public URL in the bucket foto-squadre, folder = team id.';

grant update (foto_url) on public.teams to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-squadre', 'foto-squadre', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

/** True when the file path starts with the folder of a team of the signed-in user (or an admin). */
create or replace function public.owns_team_photo(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9]{1,18}$' then
      public.owns_team(split_part(p_name, '/', 1)::bigint) or public.is_admin()
    else false
  end;
$$;

revoke execute on function public.owns_team_photo(text) from public, anon;
grant execute on function public.owns_team_photo(text) to authenticated;

create policy "Owners read their team photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'foto-squadre' and (select public.owns_team_photo(name)));
create policy "Owners add their team photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'foto-squadre' and (select public.owns_team_photo(name)));
create policy "Owners replace their team photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'foto-squadre' and (select public.owns_team_photo(name)))
  with check (bucket_id = 'foto-squadre' and (select public.owns_team_photo(name)));
create policy "Owners remove their team photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'foto-squadre' and (select public.owns_team_photo(name)));
