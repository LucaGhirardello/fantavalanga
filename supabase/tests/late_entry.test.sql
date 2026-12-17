-- Late entry (Luca, 17/12/2026): a team that has not played yet joins the running round;
-- its lineup locks 1 hour before the next race and only the later races count for it.
-- Uses the real round 7 (17–23/12/2026: Val Gardena DH 17/12 at 12:00, then St. Moritz SG
-- 18/12, …), which locked on 17/12 at 11:05 for the teams already playing.
-- Run with: npm run db:test  (inside a transaction that is rolled back).

reset role;

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000017a1', 'late-a@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000017a2', 'late-b@example.test', 'authenticated', 'authenticated');

create or replace function pg_temp.le_check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'check failed: %', p_what;
  end if;
end;
$$;

create or replace function pg_temp.le_error(p_sql text, p_code text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'expected error % but the call succeeded: %', p_code, p_sql;
exception when others then
  if sqlerrm <> p_code then
    raise exception 'expected error %, got %', p_code, sqlerrm;
  end if;
end;
$$;

-- Round 7 and 8, the first two races of round 7 and six cheap athletes (3 + 3).
create temp table t_le as
select
  (select id from public.rounds where season = '2026/27' and number = 7) as r7,
  (select id from public.rounds where season = '2026/27' and number = 8) as r8,
  (select id from public.races where fis_race_id = '135921') as gardena_dh,
  (select id from public.races where fis_race_id = '131604') as moritz_sg,
  (select array_agg(id) from (select id from public.athletes where active and gender = 'M' order by price, id limit 4) m) as men,
  (select array_agg(id) from (select id from public.athletes where active and gender = 'F' order by price, id limit 3) w) as women;
grant select on t_le to authenticated;

-- Team B already saved a lineup for round 8 (a newcomer of the morning of 17/12).
insert into public.teams (user_id, name, season, first_round_id)
select '00000000-0000-4000-8000-0000000017a2', 'Late Test B', '2026/27', r8 from t_le;
insert into public.team_members (team_id, athlete_id, purchase_price, from_round)
select t.id, a.id, a.price, l.r8
from t_le l, public.teams t, public.athletes a
where t.name = 'Late Test B' and a.id = any (l.men[1:3] || l.women);
insert into public.team_rounds (team_id, round_id, captain_id)
select t.id, l.r8, l.men[1] from t_le l, public.teams t where t.name = 'Late Test B';

set local role authenticated;

-- 1. Thursday 17/12 at 15:00: the Val Gardena DH has already started; the next race is
-- the St. Moritz SG on Friday. A new team joins round 7, locking 1 hour before it.
set local app.now = '2026-12-17 15:00+01';
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000017a1", "role": "authenticated"}';
do $$
declare
  l t_le := (select t from t_le t);
  s jsonb := public.create_team('Late Test A');
  v_lock timestamptz := (select start_time - interval '1 hour' from public.races where id = l.moritz_sg);
begin
  perform pg_temp.le_check((s->'round'->>'number')::int = 7, 'a new team gets the running round');
  perform pg_temp.le_check((s->>'editable')::boolean, 'and can edit it');
  s := public.save_lineup(l.men[1:3] || l.women, l.men[1], null);
  perform pg_temp.le_check((s->'team'->>'first_round_number')::int = 7, 'first round is 7');
  perform pg_temp.le_check((s->'round'->>'lock_at')::timestamptz = v_lock, 'own lock: 1 hour before the St. Moritz SG');
  perform pg_temp.le_check((s->'round'->>'late')::boolean, 'flagged as late entry');
  perform pg_temp.le_check(s->'free_transfers' = 'null'::jsonb, 'unlimited changes before its own lock');
  perform pg_temp.le_check((select late_lock_at from public.teams where name = 'Late Test A') = v_lock, 'lock saved');
  -- Its lineup stays hidden from the others until its lock.
  perform pg_temp.le_check(public.team_card((select id from public.teams where name = 'Late Test A'))->'round_number' = 'null'::jsonb,
    'team card hidden before its lock');
end $$;

-- 2. Team B, saved for round 8, moves into round 7 at its next save.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000017a2", "role": "authenticated"}';
do $$
declare
  l t_le := (select t from t_le t);
  s jsonb := public.my_team_state();
begin
  perform pg_temp.le_check((s->'round'->>'number')::int = 7, 'team B is offered round 7');
  s := public.save_lineup(l.men[2:4] || l.women, l.men[2], null);
  perform pg_temp.le_check((s->'team'->>'first_round_number')::int = 7, 'team B now starts in round 7');
  perform pg_temp.le_check(jsonb_array_length(s->'lineup') = 6, 'six athletes, moved to round 7');
  perform pg_temp.le_check((s->>'transfers_used')::int = 0, 'no transfer counted');
end $$;

-- 3. Friday 18/12 at 9:00 (before its lock): team A can still change, for free.
set local app.now = '2026-12-18 09:00+01';
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000017a1", "role": "authenticated"}';
do $$
declare
  l t_le := (select t from t_le t);
  s jsonb;
begin
  s := public.save_lineup(l.men[2:4] || l.women, l.men[2], null);
  perform pg_temp.le_check((s->>'transfers_used')::int = 0, 'still free before its lock');
end $$;

-- 4. Friday 18/12 at 10:00: past its lock. Frozen until the round is over.
set local app.now = '2026-12-18 10:00+01';
do $$
declare
  l t_le := (select t from t_le t);
  s jsonb := public.my_team_state();
begin
  perform pg_temp.le_check(not (s->>'editable')::boolean, 'locked after its own lock');
  perform pg_temp.le_check((s->'round'->>'number')::int = 8, 'next round shown');
  perform pg_temp.le_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, null)',
    l.men[1], l.men[2], l.men[3], l.women[1], l.women[2], l.women[3], l.men[1]), 'market_closed');
  perform pg_temp.le_check((public.team_card((select id from public.teams where name = 'Late Test A'))->>'round_number')::int = 7,
    'team card shows round 7 after its lock');
end $$;

-- 5. Race standings: the Val Gardena DH (before its lock) leaves the late teams out; the
-- St. Moritz SG (after) counts them.
reset role;
update public.races set status = 'completed' where id in ((select gardena_dh from t_le), (select moritz_sg from t_le));
set local role authenticated;
do $$
declare
  l t_le := (select t from t_le t);
  a bigint := (select id from public.teams where name = 'Late Test A');
begin
  perform pg_temp.le_check(not exists (select 1 from public.race_standings(l.gardena_dh) x where x.team_id = a),
    'late team not in the race before its lock');
  perform pg_temp.le_check(exists (select 1 from public.race_standings(l.moritz_sg) x where x.team_id = a),
    'late team in the race after its lock');
end $$;

reset role;
select 'ALL LATE ENTRY TESTS PASSED' as result;
