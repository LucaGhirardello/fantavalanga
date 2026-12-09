-- League photo (Luca, 09/12/2026): like the team photo (20261116090000_team_photo.sql).
--   * leagues.foto_url: public address of the photo in the bucket "foto-leghe"
--     (null: the app shows a blue rounded square with the league's initials);
--   * only the league's admin (the owner team) sets it, through set_league_photo();
--   * bucket "foto-leghe": public reading; the admin uploads and removes only the files
--     in the folder of their own league ("<league id>/<file>").
-- The app makes the photo square and 512×512 before uploading (limit 2 MB).

alter table public.leagues
  add column foto_url text
  check (
    foto_url ~ '^https://[A-Za-z0-9.-]+/storage/v1/object/public/foto-leghe/[0-9]+/[A-Za-z0-9._-]{1,80}$'
    and position('/foto-leghe/' || id || '/' in foto_url) > 0
  );

comment on column public.leagues.foto_url is 'League photo: public URL in the bucket foto-leghe, folder = league id.';

-- The league as the app reads it: the same fields as before, plus the photo.
create or replace function public.league_json(p_league_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', l.id,
    'name', l.name,
    'invite_code', l.invite_code,
    'closed', l.closed,
    'is_owner', l.owner_team_id = public.my_team_id(),
    'start_round_number', r.number,
    'members', (select count(*) from public.league_members m where m.league_id = l.id),
    'foto_url', l.foto_url
  )
  from public.leagues l
  join public.rounds r on r.id = l.start_round_id
  where l.id = p_league_id;
$$;

-- Admin of the league only: sets (or with null removes) the photo; the check on the column
-- keeps the address inside the league's own folder.
create function public.set_league_photo(p_league_id bigint, p_url text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_league_owner(p_league_id);
  update public.leagues set foto_url = nullif(trim(p_url), '') where id = p_league_id;
  return public.league_json(p_league_id);
end;
$$;

revoke execute on function public.set_league_photo(bigint, text) from public, anon;
grant execute on function public.set_league_photo(bigint, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-leghe', 'foto-leghe', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

/** True when the file path starts with the folder of a league the signed-in user runs (or an admin). */
create function public.owns_league_photo(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9]{1,18}$' then
      exists (
        select 1 from public.leagues l
        where l.id = split_part(p_name, '/', 1)::bigint and public.owns_team(l.owner_team_id)
      ) or public.is_admin()
    else false
  end;
$$;

revoke execute on function public.owns_league_photo(text) from public, anon;
grant execute on function public.owns_league_photo(text) to authenticated;

create policy "League admins read their league photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'foto-leghe' and (select public.owns_league_photo(name)));
create policy "League admins add their league photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'foto-leghe' and (select public.owns_league_photo(name)));
create policy "League admins replace their league photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'foto-leghe' and (select public.owns_league_photo(name)))
  with check (bucket_id = 'foto-leghe' and (select public.owns_league_photo(name)));
create policy "League admins remove their league photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'foto-leghe' and (select public.owns_league_photo(name)));
