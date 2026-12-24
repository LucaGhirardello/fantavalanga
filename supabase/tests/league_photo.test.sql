-- League photo (09/12/2026): only the league's admin sets it, inside the league's folder.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000001f1', 'lp1@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000001f2', 'lp2@example.test', 'authenticated', 'authenticated');
create temp table t_lp (one bigint, two bigint, code text) on commit drop;
grant select, insert, update on t_lp to authenticated;

-- First user: a team and two leagues (the second one to test the folder check).
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001f1", "role": "authenticated"}';
select public.create_team('Foto Lega Uno');
insert into t_lp (one, code)
select (v->>'id')::bigint, v->>'invite_code' from (select public.create_league('Lega Foto Uno') as v) x;
update t_lp set two = (public.create_league('Lega Foto Due')->>'id')::bigint;

do $$
declare
  r t_lp := (select x from t_lp x);
  v jsonb;
begin
  v := public.set_league_photo(r.one, format('https://atsmmdgetfklmmivgndk.supabase.co/storage/v1/object/public/foto-leghe/%s/a1.jpg', r.one));
  if v->>'foto_url' is null then raise exception 'check failed: own league photo not saved: %', v; end if;
  if (select l->>'foto_url' from jsonb_array_elements(public.my_leagues()) l where (l->>'id')::bigint = r.one) is null then
    raise exception 'check failed: my_leagues without the photo';
  end if;
  begin
    perform public.set_league_photo(r.one, format('https://atsmmdgetfklmmivgndk.supabase.co/storage/v1/object/public/foto-leghe/%s/a1.jpg', r.two));
    raise exception 'check failed: photo from another league''s folder accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.set_league_photo(r.one, 'https://example.com/x.jpg');
    raise exception 'check failed: photo from another site accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.set_league_photo(r.one, format('https://evil.example.com/storage/v1/object/public/foto-leghe/%s/a1.jpg', r.one));
    raise exception 'check failed: right path on another host accepted';
  exception when check_violation then null;
  end;
  if public.set_league_photo(r.one, null)->>'foto_url' is not null then raise exception 'check failed: photo not removed'; end if;
  -- Storage: own league folder yes, odd paths no.
  if not public.owns_league_photo(r.one || '/a1.jpg') then raise exception 'check failed: own league folder refused'; end if;
  if public.owns_league_photo('../x.jpg') then raise exception 'check failed: odd path allowed'; end if;
end $$;

-- Second user: joins the first league as a member, but is not its admin.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001f2", "role": "authenticated"}';
select public.create_team('Foto Lega Due');
select public.join_league((select code from t_lp));
do $$
declare r t_lp := (select x from t_lp x);
begin
  begin
    perform public.set_league_photo(r.one, format('https://atsmmdgetfklmmivgndk.supabase.co/storage/v1/object/public/foto-leghe/%s/b1.jpg', r.one));
    raise exception 'check failed: a member who is not the admin changed the photo';
  exception when others then
    if sqlerrm <> 'not_league_owner' then raise; end if;
  end;
  if public.owns_league_photo(r.one || '/b1.jpg') then raise exception 'check failed: member may upload into the league folder'; end if;
end $$;
reset role;

select 'ALL LEAGUE PHOTO TESTS PASSED' as result;
