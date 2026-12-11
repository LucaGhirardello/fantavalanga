-- Rule tests for standings and private leagues (SPEC 3.7, 3.8).
-- Run with: npm run db:test  (inside a transaction that is rolled back).

reset role;
set local app.now = '2026-11-04 12:00+01';
delete from public.season_standings_snapshot; -- saved real standings would hide the test teams (rolled back)

-- Three throwaway users and teams. Team A is created first (last tie-break).
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000a1', 'a@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000b1', 'b@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000c1', 'c@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000d1', 'd@example.test', 'authenticated', 'authenticated');

create temp table t_league as
select
  (select id from public.rounds where season = public.current_season() and number = 1) as r1,
  (select id from public.rounds where season = public.current_season() and number = 2) as r2,
  (select id from public.rounds where season = public.current_season() and number = 3) as r3,
  null::bigint as a, null::bigint as b, null::bigint as c, null::bigint as league, null::text as code;

insert into public.teams (user_id, name, season, first_round_id, created_at)
select '00000000-0000-4000-8000-0000000000a1', 'Test A', public.current_season(), r1, '2026-10-01' from t_league;
insert into public.teams (user_id, name, season, first_round_id, created_at)
select '00000000-0000-4000-8000-0000000000b1', 'Test B', public.current_season(), r1, '2026-10-02' from t_league;
insert into public.teams (user_id, name, season, first_round_id, created_at)
select '00000000-0000-4000-8000-0000000000c1', 'Test C', public.current_season(), r1, '2026-10-03' from t_league;
update t_league set
  a = (select id from public.teams where name = 'Test A'),
  b = (select id from public.teams where name = 'Test B'),
  c = (select id from public.teams where name = 'Test C');

-- Only the test teams count: other teams' points are cleared inside the transaction.
delete from public.team_rounds;
-- Rounds 1 and 2 played; round 3 only has saved lineups (0 points, not played).
-- Later rounds are not played either, whatever the real season has reached (01/12: the
-- real round 4 was completed, so it became the "last played" round of the test).
update public.races set status = 'completed'
where round_id in (select r1 from t_league union select r2 from t_league);
update public.races set status = 'scheduled', is_world_champs = false
where round_id in (select id from public.rounds where season = public.current_season() and number >= 3);
insert into public.team_rounds (team_id, round_id, points)
select a, r1, 100 from t_league union all select b, r1, 120 from t_league union all select c, r1, 50 from t_league
union all select a, r2, 120 from t_league union all select b, r2, 100 from t_league union all select c, r2, 50 from t_league
union all select a, r3, 0 from t_league union all select b, r3, 0 from t_league;

grant select, update on t_league to authenticated, anon;

create or replace function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'check failed: %', p_what;
  end if;
end;
$$;

create or replace function pg_temp.expect_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected error % but the call succeeded: %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then
    raise exception 'expected error %, got %', p_code, sqlerrm;
  end if;
end;
$$;

create or replace function pg_temp.order_of(p_sql text) returns text language plpgsql as $$
declare v text;
begin
  execute format('select string_agg(team_name || ''='' || points || ''#'' || rank, '' '' order by rank) from (%s) s where team_name like ''Test %%''', p_sql)
  into v;
  return v;
end;
$$;

-- 1. Standings, readable without signing in.
set local role anon;
do $$
begin
  -- A and B tie on 220 with one round won each: A made more in the last round (120 vs 100).
  perform pg_temp.check(pg_temp.order_of('select * from public.season_standings()') = 'Test A=220#1 Test B=220#2 Test C=100#3',
    'general standings with tie-break: ' || pg_temp.order_of('select * from public.season_standings()'));
  perform pg_temp.check(pg_temp.order_of('select * from public.round_standings(1::smallint)') = 'Test B=120#1 Test A=100#2 Test C=50#3',
    'round 1 standings');
  perform pg_temp.check(pg_temp.order_of('select * from public.round_standings()') = 'Test A=120#1 Test B=100#2 Test C=50#3',
    'default round = last played (2), round 3 not played');
  -- Round 1 ends Sunday 25 Oct, round 2 Sunday 15 Nov.
  perform pg_temp.check(pg_temp.order_of($q$select * from public.month_standings('2026-10')$q$) = 'Test B=120#1 Test A=100#2 Test C=50#3',
    'October standings');
  perform pg_temp.check(pg_temp.order_of('select * from public.month_standings()') = 'Test A=120#1 Test B=100#2 Test C=50#3',
    'default month = month of the last round played');
  perform pg_temp.check(not exists (select 1 from public.worlds_standings()), 'no World Championship round played yet');
  perform pg_temp.expect_error('select * from public.team_rounds', 'permission denied for table team_rounds');
  perform pg_temp.expect_error('select public.my_leagues()', 'permission denied for function my_leagues');
end $$;

-- 2. Team A creates a league: default start is the current round (2), code of 6 characters.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';
do $$
declare l jsonb;
begin
  perform pg_temp.expect_error($q$select public.create_league(' x ')$q$, 'invalid_name');
  l := public.create_league('  Amici della neve  ');
  perform pg_temp.check(l->>'name' = 'Amici della neve', 'name trimmed');
  perform pg_temp.check((l->>'start_round_number')::int = 2, 'default start round = current round');
  perform pg_temp.check(l->>'invite_code' ~ '^[A-HJ-NP-Z2-9]{6}$', 'invite code format');
  perform pg_temp.check((l->>'is_owner')::boolean and (l->>'members')::int = 1, 'owner is a member');
  update t_league set league = (l->>'id')::bigint, code = l->>'invite_code';
end $$;

-- 3. Team B joins with the code typed loosely; team C cannot see the league.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000b1", "role": "authenticated"}';
do $$
declare
  t t_league := (select x from t_league x);
  l jsonb;
begin
  l := public.join_league(' ' || lower(substr(t.code, 1, 3)) || '-' || lower(substr(t.code, 4)) || ' ');
  perform pg_temp.check((l->>'members')::int = 2 and not (l->>'is_owner')::boolean, 'B joined');
  l := public.join_league(t.code);
  perform pg_temp.check((l->>'members')::int = 2, 'joining twice changes nothing');
  -- League standings: only its teams, only from round 2.
  perform pg_temp.check(pg_temp.order_of(format('select * from public.league_standings(%s)', t.league)) = 'Test A=120#1 Test B=100#2',
    'league standings from the start round');
  perform pg_temp.expect_error(format('select public.update_league(%s, %L)', t.league, 'Nuovo'), 'not_league_owner');
  perform public.leave_league(t.league);
  perform pg_temp.check(jsonb_array_length(public.my_leagues()) = 0, 'B left');
  perform public.join_league(t.code);
end $$;

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000c1", "role": "authenticated"}';
do $$
declare t t_league := (select x from t_league x);
begin
  perform pg_temp.expect_error($q$select public.join_league('ZZZZZZ')$q$, 'league_not_found');
  perform pg_temp.expect_error(format('select * from public.league_standings(%s)', t.league), 'not_league_member');
  perform pg_temp.check(not exists (select 1 from public.leagues), 'invite codes hidden from non-members');
end $$;

-- 4. The owner moves the start to round 1, closes the league, removes B.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';
do $$
declare
  t t_league := (select x from t_league x);
  l jsonb;
begin
  l := public.update_league(t.league, p_start_round => 1::smallint);
  perform pg_temp.check((l->>'start_round_number')::int = 1, 'start round changed');
  perform pg_temp.check(pg_temp.order_of(format('select * from public.league_standings(%s)', t.league)) = 'Test A=220#1 Test B=220#2',
    'league standings from round 1, with tie-break');
  perform pg_temp.check((public.my_leagues()->0->>'my_rank')::int = 1, 'my position in the league');
  perform pg_temp.expect_error(format('select public.update_league(%s, p_start_round => 40::smallint)', t.league), 'invalid_round');
  l := public.update_league(t.league, p_closed => true);
  perform pg_temp.check((l->>'closed')::boolean, 'league closed');
  perform pg_temp.expect_error(format('select public.leave_league(%s)', t.league), 'owner_cannot_leave');
  perform pg_temp.expect_error(format('select public.remove_league_member(%s, %s)', t.league, t.a), 'owner_cannot_leave');
  perform public.remove_league_member(t.league, t.b);
  perform pg_temp.check((public.my_leagues()->0->>'members')::int = 1, 'B removed');
end $$;

-- 5. A closed league takes nobody new.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000c1", "role": "authenticated"}';
do $$
declare t t_league := (select x from t_league x);
begin
  perform pg_temp.expect_error(format('select public.join_league(%L)', t.code), 'league_closed');
end $$;

-- 6. At most 10 leagues per team; no team, no league.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';
do $$
begin
  for i in 2..10 loop
    perform public.create_league('Lega ' || i);
  end loop;
  perform pg_temp.check(jsonb_array_length(public.my_leagues()) = 10, '10 leagues');
  -- A league counting from round 3 (not played): everybody at zero, so no position (23/11/2026).
  perform public.update_league((select (x->>'id')::bigint from jsonb_array_elements(public.my_leagues()) x where x->>'name' = 'Lega 2'), p_start_round => 3::smallint);
  perform pg_temp.check(
    (select x->>'my_rank' is null from jsonb_array_elements(public.my_leagues()) x where x->>'name' = 'Lega 2'),
    'no position while everybody is at zero');
  perform pg_temp.check(
    (select x->>'my_rank' = '1' from jsonb_array_elements(public.my_leagues()) x where x->>'name' = 'Lega 3'),
    'a position once there are points');
  perform pg_temp.expect_error($q$select public.create_league('Lega 11')$q$, 'too_many_leagues');
end $$;

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d1", "role": "authenticated"}';
do $$
begin
  perform pg_temp.expect_error($q$select public.create_league('Senza squadra')$q$, 'no_team');
end $$;

reset role;
select 'ALL STANDINGS AND LEAGUE TESTS PASSED' as result;

-- 7. Super Lega: leagues with at least 3 teams, by the average of their teams' points.
reset role;
do $$
declare t t_league := (select x from t_league x);
begin
  -- League 1 (start round 1, closed by the test above): reopen it and give it A, B, C.
  update public.leagues set closed = false where id = t.league;
  insert into public.league_members (league_id, team_id) values (t.league, t.b), (t.league, t.c)
  on conflict do nothing;
end $$;

set local role anon;
do $$
declare
  t t_league := (select x from t_league x);
  top record;
begin
  select * into top from public.super_league_standings() where league_id = t.league;
  -- A 220, B 220, C 100 from round 1: average 180.
  perform pg_temp.check(top.members = 3 and top.points = 180.0, 'Super Lega average: ' || coalesce(top.points::text, 'missing'));
  -- The league photo comes with the row (11/12/2026); the test league has none.
  perform pg_temp.check(top.foto_url is null, 'Super Lega: no photo for a league without one');
  perform pg_temp.check(not exists (select 1 from public.super_league_standings() where members < 3), 'leagues with fewer than 3 teams excluded');
  -- The test leagues created by A with only A in them (Lega 2..10) are not listed.
  perform pg_temp.check(not exists (select 1 from public.super_league_standings() where league_name like 'Lega %'), 'one-team leagues not listed');
end $$;

-- 8. Athlete standings are public and only list athletes who scored.
do $$
begin
  perform pg_temp.check(not exists (select 1 from public.athlete_standings() where races = 0), 'athletes with scores only');
  perform pg_temp.check(
    (select count(*) from public.athlete_standings(1::smallint)) <= (select count(*) from public.athlete_standings()),
    'one round is a subset of the season');
end $$;

reset role;
select 'ALL SUPER LEGA AND ATHLETE STANDINGS TESTS PASSED' as result;

