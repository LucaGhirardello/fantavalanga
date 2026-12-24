-- Team photo (SPEC 5b, A8): only the owner sets it and uploads into the team's folder.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000e7', 'p1@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000e8', 'p2@example.test', 'authenticated', 'authenticated');
insert into public.teams (user_id, name, season) values
  ('00000000-0000-4000-8000-0000000000e7', 'Foto Uno', public.current_season()),
  ('00000000-0000-4000-8000-0000000000e8', 'Foto Due', public.current_season());
create temp table t_photo as
select (select id from public.teams where name = 'Foto Uno') as one, (select id from public.teams where name = 'Foto Due') as two;
grant select on t_photo to authenticated, anon;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000e7", "role": "authenticated"}';
do $$
declare t t_photo := (select x from t_photo x);
begin
  update public.teams set foto_url = format('https://atsmmdgetfklmmivgndk.supabase.co/storage/v1/object/public/foto-squadre/%s/a1.jpg', t.one) where id = t.one;
  if (select foto_url from public.teams where id = t.one) is null then raise exception 'check failed: own photo not saved'; end if;
  begin
    update public.teams set foto_url = format('https://atsmmdgetfklmmivgndk.supabase.co/storage/v1/object/public/foto-squadre/%s/a1.jpg', t.two) where id = t.one;
    raise exception 'check failed: photo from another team''s folder accepted';
  exception when check_violation then null;
  end;
  begin
    update public.teams set foto_url = 'https://example.com/x.jpg' where id = t.one;
    raise exception 'check failed: photo from another site accepted';
  exception when check_violation then null;
  end;
  begin
    update public.teams set foto_url = format('https://evil.example.com/storage/v1/object/public/foto-squadre/%s/a1.jpg', t.one) where id = t.one;
    raise exception 'check failed: right path on another host accepted';
  exception when check_violation then null;
  end;
  -- Someone else's team: nothing changes (RLS).
  update public.teams set foto_url = null where id = t.two;
  -- Storage: own folder yes, other team's folder no.
  if not public.owns_team_photo(t.one || '/a1.jpg') then raise exception 'check failed: own folder refused'; end if;
  if public.owns_team_photo(t.two || '/a1.jpg') then raise exception 'check failed: other team folder allowed'; end if;
  if public.owns_team_photo('../x.jpg') then raise exception 'check failed: odd path allowed'; end if;
end $$;
reset role;

select 'ALL TEAM PHOTO TESTS PASSED' as result;
