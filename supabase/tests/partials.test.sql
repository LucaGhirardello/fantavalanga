-- X1 "Parziali dopo la prima manche" (27/11/2026): provisional league standing from the
-- second-run start order, only for leagues with the switch on, only for their members,
-- never once the final points exist; the real points are not touched.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000007a1', 'x1-a@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000007a2', 'x1-b@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000007a3', 'x1-c@example.test', 'authenticated', 'authenticated');

create temp table x1 as
select
  (select id from public.rounds where season = public.current_season() order by number limit 1) as round_id,
  (select array_agg(id order by id) from (select id from public.athletes where gender = 'F' order by id limit 4) a) as w,
  null::bigint as race, null::bigint as tx, null::bigint as ty, null::bigint as tz, null::bigint as league, null::bigint as plain;
grant select on x1 to authenticated;

insert into public.races (round_id, race_date, location, country, discipline, gender)
select round_id, '2027-05-01', 'X1 Prova', 'USA', 'GS', 'F' from x1;
update x1 set race = (select max(id) from public.races);

insert into public.teams (user_id, name, season, first_round_id) select '00000000-0000-4000-8000-0000000007a1', 'X1 Valanga', public.current_season(), round_id from x1;
insert into public.teams (user_id, name, season, first_round_id) select '00000000-0000-4000-8000-0000000007a2', 'X1 Bufera', public.current_season(), round_id from x1;
insert into public.teams (user_id, name, season, first_round_id) select '00000000-0000-4000-8000-0000000007a3', 'X1 Fuori', public.current_season(), round_id from x1;
update x1 set tx = (select id from public.teams where name = 'X1 Valanga'), ty = (select id from public.teams where name = 'X1 Bufera'),
  tz = (select id from public.teams where name = 'X1 Fuori');

-- Valanga: athletes 1 and 2, captain 2. Bufera: athletes 3 and 4, captain 4.
insert into public.team_members (team_id, athlete_id, purchase_price, from_round)
select tx, w[1], 10, round_id from x1 union all select tx, w[2], 10, round_id from x1
union all select ty, w[3], 10, round_id from x1 union all select ty, w[4], 10, round_id from x1;
insert into public.team_rounds (team_id, round_id, captain_id)
select tx, round_id, w[2] from x1 union all select ty, round_id, w[4] from x1;

insert into public.leagues (name, invite_code, owner_team_id, start_round_id, mostra_parziali)
select 'X1 Pullman', 'X1PULL', tx, round_id, true from x1;
insert into public.leagues (name, invite_code, owner_team_id, start_round_id)
select 'X1 Normale', 'X1NORM', tx, round_id from x1;
update x1 set league = (select id from public.leagues where invite_code = 'X1PULL'), plain = (select id from public.leagues where invite_code = 'X1NORM');
insert into public.league_members (league_id, team_id)
select league, tx from x1 union all select league, ty from x1 union all select plain, tx from x1 union all select plain, ty from x1;

-- Run-1 start list (no order), then the second-run order: 4 athletes, so
-- order 1 = 4th after run 1 (50 pt), 2 = 3rd (60), 3 = 2nd (80), 4 = 1st (100).
insert into public.race_start_list (race_id, athlete_id, bib)
select race, w[i], i from x1, generate_series(1, 4) i;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007a1", "role": "authenticated"}';
do $$
begin
  if exists (select 1 from public.classifica_parziale_lega((select league from x1), (select race from x1))) then
    raise exception 'partials before the second-run order';
  end if;
end $$;

reset role;
update public.race_start_list s set run2_order = o.ord
from (select race, w[1] as a, 1 as ord from x1 union all select race, w[2], 2 from x1 union all select race, w[3], 3 from x1 union all select race, w[4], 4 from x1) o
where s.race_id = o.race and s.athlete_id = o.a;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007a1", "role": "authenticated"}';
do $$
declare v text;
begin
  -- Valanga: 50 + 60 x 2 = 170. Bufera: 80 + 100 x 2 = 280.
  select string_agg(team_name || '=' || points || '#' || rank, ' ' order by rank) into v
  from public.classifica_parziale_lega((select league from x1), (select race from x1));
  if v is distinct from 'X1 Bufera=280#1 X1 Valanga=170#2' then raise exception 'partials wrong: %', v; end if;
  -- A league without the switch: nothing.
  if exists (select 1 from public.classifica_parziale_lega((select plain from x1), (select race from x1))) then
    raise exception 'partials for a league without the switch';
  end if;
end $$;

-- Not a member: nothing.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007a3", "role": "authenticated"}';
do $$
begin
  if exists (select 1 from public.classifica_parziale_lega((select league from x1), (select race from x1))) then
    raise exception 'partials for a non-member';
  end if;
end $$;

-- Once the final points exist: nothing, and they are not changed.
reset role;
insert into public.athlete_race_scores (race_id, athlete_id, total) select race, w[1], 7 from x1;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007a1", "role": "authenticated"}';
set local role authenticated;
do $$
begin
  if exists (select 1 from public.classifica_parziale_lega((select league from x1), (select race from x1))) then
    raise exception 'partials after the final points';
  end if;
end $$;
reset role;
do $$
begin
  if (select total from public.athlete_race_scores where race_id = (select race from x1)) <> 7 then
    raise exception 'final points changed';
  end if;
end $$;
-- Clean up, so the tests that follow see the calendar as before.
delete from public.athlete_race_scores where race_id = (select race from x1);
delete from public.races where id = (select race from x1);
delete from public.teams where id in (select tx from x1 union all select ty from x1 union all select tz from x1);
delete from auth.users where email like 'x1-%@example.test';
select 'ALL PARTIALS TESTS PASSED' as result;
