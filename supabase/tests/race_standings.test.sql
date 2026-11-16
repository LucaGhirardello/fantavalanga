-- Standings of a single race: lineup points in that race, captain doubled.
-- Run with: npm run db:test  (inside a transaction that is rolled back).

reset role;
set local app.now = '2026-11-04 12:00+01';

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000f7', 'e@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000f8', 'f@example.test', 'authenticated', 'authenticated');

create temp table t_rs as
select
  (select id from public.rounds where season = public.current_season() and number = 1) as r1,
  (select id from public.races x where x.round_id = (select id from public.rounds where season = public.current_season() and number = 1) and x.gender = 'F' limit 1) as race,
  (select id from public.athletes where gender = 'F' order by id limit 1) as w1,
  (select id from public.athletes where gender = 'F' order by id offset 1 limit 1) as w2,
  null::bigint as a, null::bigint as b;

insert into public.teams (user_id, name, season, first_round_id, created_at)
select '00000000-0000-4000-8000-0000000000f7', 'Race A', public.current_season(), r1, '2026-10-01' from t_rs;
insert into public.teams (user_id, name, season, first_round_id, created_at)
select '00000000-0000-4000-8000-0000000000f8', 'Race B', public.current_season(), r1, '2026-10-02' from t_rs;
update t_rs set a = (select id from public.teams where name = 'Race A'), b = (select id from public.teams where name = 'Race B');

update public.races set status = 'completed' where id = (select race from t_rs);
delete from public.athlete_race_scores where race_id = (select race from t_rs);
delete from public.race_results where race_id = (select race from t_rs);
insert into public.race_results (race_id, athlete_id, rank, status) select race, w1, 1, 'OK' from t_rs union all select race, w2, 5, 'OK' from t_rs;
insert into public.athlete_race_scores (race_id, athlete_id, total) select race, w1, 100 from t_rs union all select race, w2, 30 from t_rs;
-- A: both women, captain w2 (30 × 2 + 100 = 160). B: only w1, captain w1 (100 × 2 = 200).
insert into public.team_members (team_id, athlete_id, purchase_price, from_round)
select a, w1, 10, r1 from t_rs union all select a, w2, 10, r1 from t_rs union all select b, w1, 10, r1 from t_rs;
insert into public.team_rounds (team_id, round_id, captain_id, points)
select a, r1, w2, 0 from t_rs union all select b, r1, w1, 0 from t_rs
on conflict (team_id, round_id) do update set captain_id = excluded.captain_id;

grant select on t_rs to anon, authenticated;
set local role anon;
do $$
declare v text;
begin
  select string_agg(team_name || '=' || points || '#' || rank, ' ' order by rank) into v
  from public.race_standings((select race from t_rs)) where team_name like 'Race %';
  if v is distinct from 'Race B=200#1 Race A=160#2' then
    raise exception 'race standings: %', v;
  end if;
  if exists (select 1 from public.race_standings(-1)) then
    raise exception 'unknown race should give no rows';
  end if;
end;
$$;
reset role;

select 'ALL RACE STANDINGS TESTS PASSED' as result;
