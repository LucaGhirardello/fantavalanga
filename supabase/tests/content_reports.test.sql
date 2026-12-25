-- Reports of names and photos (20/12/2026): players report, only the admin reads and acts.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000019c1', 'report-owner@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000019c2', 'report-player@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000019c3', 'report-admin@example.test', 'authenticated', 'authenticated');
update public.profiles set role = 'admin' where user_id = '00000000-0000-4000-8000-0000000019c3';
create temp table t_cr (team bigint, league bigint, code text) on commit drop;
grant select, insert, update on t_cr to authenticated;

create or replace function pg_temp.cr_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected error % but the call succeeded: %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then
    raise exception 'expected error %, got %', p_code, sqlerrm;
  end if;
end;
$$;

-- Owner: a team with a photo and a league.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019c1", "role": "authenticated"}';
insert into t_cr (team) select (public.create_team('Segnalata Uno')->'team'->>'id')::bigint;
update t_cr set league = (v->>'id')::bigint, code = v->>'invite_code' from (select public.create_league('Lega Segnalata') as v) x;
update public.teams set foto_url = format('https://atsmmdgetfklmmivgndk.supabase.co/storage/v1/object/public/foto-squadre/%s/a.jpg', (select team from t_cr))
where id = (select team from t_cr);

-- Another player reports the team's name and photo; the league only after joining it.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019c2", "role": "authenticated"}';
select public.create_team('Segnalatore');
select public.report_content((select team from t_cr), null, 'name');
select public.report_content((select team from t_cr), null, 'name'); -- the same open report: counted once
select public.report_content((select team from t_cr), null, 'photo');
select pg_temp.cr_error($$select public.report_content(null, (select league from t_cr), 'name')$$, 'league not found');
select public.join_league((select code from t_cr));
select public.report_content(null, (select league from t_cr), 'name');
select pg_temp.cr_error($$select public.report_content((select team from t_cr), (select league from t_cr), 'name')$$, 'report one team or one league');
select pg_temp.cr_error($$select public.report_content((select team from t_cr), null, 'other')$$, 'unknown reason');
select pg_temp.cr_error($$select public.report_content((select team from t_cr), null, 'block')$$, 'unknown reason'); -- blocks come only from block_team()
select pg_temp.cr_error($$select public.report_content(-1, null, 'name')$$, 'team not found');
-- Players never read reports nor act on them.
do $$ begin
  if (select count(*) from public.content_reports) <> 0 then raise exception 'check failed: player reads reports'; end if;
end $$;
select pg_temp.cr_error($$select public.admin_reports()$$, 'admin only');
select pg_temp.cr_error($$select public.admin_moderate((select team from t_cr), null, 'reset_name')$$, 'admin only');

-- Admin: sees the team and the league, removes the photo, resets the league's name.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000019c3", "role": "authenticated"}';
do $$
declare
  r t_cr := (select x from t_cr x);
  v jsonb := public.admin_reports();
  team_row jsonb := (select e from jsonb_array_elements(v) e where (e->>'team_id')::bigint = r.team);
begin
  if team_row is null or (team_row->>'reporters')::int <> 1 or not (team_row->>'name_reported')::boolean
     or not (team_row->>'photo_reported')::boolean or team_row->>'foto_url' is null then
    raise exception 'check failed: team report: %', v;
  end if;
  if not exists (select 1 from jsonb_array_elements(v) e where (e->>'league_id')::bigint = r.league) then
    raise exception 'check failed: league report missing: %', v;
  end if;
  perform public.admin_moderate(r.team, null, 'remove_photo');
  perform public.admin_moderate(null, r.league, 'reset_name');
  if (select foto_url from public.teams where id = r.team) is not null then raise exception 'check failed: photo not removed'; end if;
  if (select name from public.teams where id = r.team) <> 'Segnalata Uno' then raise exception 'check failed: team name changed'; end if;
  if (select name from public.leagues where id = r.league) <> 'Lega ' || r.league then raise exception 'check failed: league name not reset'; end if;
  if jsonb_array_length(public.admin_reports()) <> 0 then raise exception 'check failed: reports still open'; end if;
  if (select count(*) from public.content_reports where resolved_at is null and (team_id = r.team or league_id = r.league)) <> 0 then
    raise exception 'check failed: open reports left';
  end if;
end $$;
reset role;

-- Not signed in: no reports.
set local role anon;
select pg_temp.cr_error($$select public.report_content(1, null, 'name')$$, 'permission denied for function report_content');
reset role;

select 'ALL CONTENT REPORT TESTS PASSED' as result;
