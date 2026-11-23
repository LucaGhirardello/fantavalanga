-- Admin tools (23/11/2026): bonus points given straight to a team and extra snowflakes.
-- Uses the teams of standings_leagues.test.sql (A 220, B 220, C 100, rounds 1-2 played).
reset role;
update public.profiles set role = 'admin' where user_id = '00000000-0000-4000-8000-0000000000d1';

-- A plain player can neither give bonuses nor change budgets, not even their own.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';
do $$
begin
  perform pg_temp.expect_error(format('select public.admin_add_team_bonus(%s, 50, %L)', (select a from t_league), 'furbo'), 'not_allowed');
  perform pg_temp.expect_error(format('select public.admin_set_extra_budget(%s, 20)', (select a from t_league)), 'not_allowed');
  perform pg_temp.expect_error(format('update public.teams set extra_budget = 20 where id = %s', (select a from t_league)), 'permission denied for table teams');
end $$;

-- The admin gives Test C 150 points: C goes first, and wins round 2 too (200 > 120),
-- so B (round 1 won) passes A in the tie-break.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d1", "role": "authenticated"}';
do $$
declare v_id bigint;
begin
  v_id := public.admin_add_team_bonus((select c from t_league), 150, 'Premio della prova');
  perform pg_temp.check(pg_temp.order_of('select * from public.season_standings()') = 'Test C=250#1 Test B=220#2 Test A=220#3',
    'bonus in the general standings: ' || pg_temp.order_of('select * from public.season_standings()'));
  perform pg_temp.check(
    (select round_id from public.team_bonuses where id = v_id) = (select r2 from t_league),
    'the bonus counts in the last round played');
  perform public.admin_set_extra_budget((select c from t_league), 10);
  perform pg_temp.check((select extra_budget from public.teams where id = (select c from t_league)) = 10, 'extra snowflakes saved');
  -- Going down: no notice (checked below).
  perform public.admin_set_extra_budget((select c from t_league), 4);
  perform pg_temp.expect_error(format('select public.admin_set_extra_budget(%s, 101)', (select c from t_league)), 'invalid_extra');
end $$;

-- The owner of C sees the bonus, the owner of A does not.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000c1", "role": "authenticated"}';
do $$ begin
  perform pg_temp.check((select count(*) from public.team_bonuses) = 1, 'owner sees their bonus');
end $$;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';
do $$ begin
  perform pg_temp.check((select count(*) from public.team_bonuses) = 0, 'other players do not see it');
end $$;

-- Removed by mistake: C back to 100.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d1", "role": "authenticated"}';
do $$ begin
  perform public.admin_delete_team_bonus((select id from public.team_bonuses limit 1));
  perform pg_temp.check(pg_temp.order_of('select * from public.season_standings()') = 'Test A=220#1 Test B=220#2 Test C=100#3',
    'bonus removed: ' || pg_temp.order_of('select * from public.season_standings()'));
end $$;
reset role;
-- A notice for the team when the extra snowflakes go up (23/11/2026), none when they go down.
do $$ begin
  perform pg_temp.check((select count(*) from public.team_notices where team_id = (select c from t_league)) = 1, 'one notice: ' || (select count(*) from public.team_notices where team_id = (select c from t_league)));
  perform pg_temp.check(exists (select 1 from public.team_notices where team_id = (select c from t_league) and amount = 10 and total = 110), 'notice of +10, budget 110');
end $$;
select 'ALL TEAM BONUS TESTS PASSED' as result;
