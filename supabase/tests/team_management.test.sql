-- Rule tests for team management (SPEC 3.1, 3.4, 3.6, 3.7).
-- Run with: npm run db:test  (wraps this file in a transaction that is rolled back,
-- so nothing is left in the database). A failed check raises an exception.

-- Another test file (live_sync) moves the first race to 14/11: round 1 back to its dates,
-- so that on 25/10 no race of round 1 is still ahead (late entry, 17/12/2026).
update public.races set start_time = null
where round_id = (select id from public.rounds where season = '2026/27' and number = 1);

-- A throwaway user, only visible inside the test transaction.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-000000000001', 'rules-test@example.test', 'authenticated', 'authenticated');

create temp table t_ids as
select
  (select id from public.athletes where last_name = 'Franzoni') as franzoni,
  (select id from public.athletes where last_name = 'Paris' and first_name = 'Dominik') as paris,
  (select id from public.athletes where last_name = 'Hirscher') as hirscher,
  (select id from public.athletes where last_name = 'Feller') as feller,
  (select id from public.athletes where last_name = 'Odermatt') as odermatt,
  (select id from public.athletes where last_name = 'Braathen') as braathen,
  (select id from public.athletes where last_name = 'Goggia') as goggia,
  (select id from public.athletes where last_name = 'Della Mea') as dellamea,
  (select id from public.athletes where last_name = 'Zenere') as zenere,
  (select id from public.athletes where last_name = 'Shiffrin') as shiffrin,
  (select id from public.athletes where last_name = 'Aicher') as aicher,
  (select id from public.athletes where last_name = 'Robinson' and first_name = 'Alice') as robinson,
  (select id from public.athletes where last_name = 'Vonn') as vonn;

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

create or replace function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'check failed: %', p_what;
  end if;
end;
$$;

grant select on t_ids to authenticated;

-- From here on we act as the test user, through the same entry points as the app.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';

-- 1. Sunday 25 Oct, round 1 (Sölden) running and its last race already started: a new
-- team starts from round 2 (with a race still ahead it would join round 1: late_entry test).
set local app.now = '2026-10-25 12:00+01';
do $$
declare s jsonb := public.create_team('  Squadra Test  ');
begin
  perform pg_temp.check(s->'team'->>'name' = 'Squadra Test', 'name is trimmed');
  perform pg_temp.check((s->'round'->>'number')::int = 2, format('open round is 2 (state: %s)', s->'round'));
  perform pg_temp.check((s->>'editable')::boolean, 'a new team can edit during a running round');
  perform pg_temp.expect_error($q$select public.create_team('Altra')$q$, 'team_exists');
end $$;

-- 2. Invalid lineups are rejected.
do $$
declare i t_ids := (select t from t_ids t);
begin
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s], %s, %s)',
    i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.franzoni, i.goggia), 'six_athletes');
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, %s)',
    i.franzoni, i.paris, i.hirscher, i.feller, i.goggia, i.dellamea, i.franzoni, i.goggia), 'three_and_three');
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, %s)',
    i.odermatt, i.braathen, i.franzoni, i.aicher, i.goggia, i.dellamea, i.odermatt, i.goggia), 'over_budget');
  -- Captain only (no vice-captain since 06/11/2026): it must be in the lineup.
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, null)',
    i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere, i.odermatt), 'no_captain');
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], null, null)',
    i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere), 'no_captain');
end $$;

-- 3. A valid lineup (82 credits); unlimited changes before the first round.
do $$
declare
  i t_ids := (select t from t_ids t);
  s jsonb;
begin
  s := public.save_lineup(array[i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere], i.franzoni, i.goggia);
  perform pg_temp.check(jsonb_array_length(s->'lineup') = 6, 'six athletes saved');
  perform pg_temp.check((s->'team'->>'first_round_number')::int = 2, 'first round is 2');
  perform pg_temp.check(s->'free_transfers' = 'null'::jsonb, 'unlimited transfers before the first round');
  -- Swap Hirscher for Feller and back: still no transfers counted.
  s := public.save_lineup(array[i.franzoni, i.paris, i.feller, i.goggia, i.dellamea, i.zenere], i.paris, i.zenere);
  s := public.save_lineup(array[i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere], i.franzoni, i.goggia);
  perform pg_temp.check((s->>'transfers_used')::int = 0 and (s->>'penalty')::int = 0, 'no transfers in the first round');
  perform pg_temp.check((select count(*) from public.team_members) = 6, 'no leftover rows after swapping back');
  perform pg_temp.check((s->>'captain_id')::bigint = i.franzoni, 'captain saved');
end $$;

-- 4. Saturday 14 Nov, round 2 (Levi) running: the team played it, so it is frozen.
set local app.now = '2026-11-14 12:00+01';
do $$
declare
  i t_ids := (select t from t_ids t);
  s jsonb := public.my_team_state();
begin
  perform pg_temp.check(not (s->>'editable')::boolean, 'locked during its round');
  perform pg_temp.check(s->>'unlock_at' is not null, 'unlock time shown');
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, %s)',
    i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere, i.franzoni, i.goggia), 'market_closed');
end $$;

-- 5. Tuesday 17 Nov, round 3 open: 1 free transfer, no more.
set local app.now = '2026-11-17 12:00+01';
do $$
declare
  i t_ids := (select t from t_ids t);
  s jsonb := public.my_team_state();
begin
  perform pg_temp.check((s->>'editable')::boolean, 'open again after the last race');
  perform pg_temp.check((s->>'free_transfers')::int = 1, 'one free transfer');
  -- Two changes with one free transfer: refused (no paid extra transfers).
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, %s)',
    i.franzoni, i.paris, i.feller, i.goggia, i.dellamea, i.robinson, i.franzoni, i.goggia), 'no_free_transfers');
  s := public.save_lineup(array[i.franzoni, i.paris, i.feller, i.goggia, i.dellamea, i.zenere], i.franzoni, i.goggia);
  perform pg_temp.check((s->>'transfers_used')::int = 1, 'one change allowed');
  -- The change is final (Luca, 24/11/2026): no undo and no other change this round.
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, null)',
    i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere, i.paris), 'transfer_final');
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, null)',
    i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.robinson, i.paris), 'transfer_final');
  -- The captain can still change, for free.
  s := public.save_lineup(array[i.franzoni, i.paris, i.feller, i.goggia, i.dellamea, i.zenere], i.paris, i.goggia);
  perform pg_temp.check((s->>'transfers_used')::int = 1, 'still one change');
  perform pg_temp.check((s->>'captain_id')::bigint = i.paris, 'captain changed for free');
end $$;

-- 6. Tuesday 24 Nov, round 4: the unused transfer is lost (still 1); no joker.
set local app.now = '2026-11-24 12:00+01';
do $$
declare
  i t_ids := (select t from t_ids t);
  s jsonb := public.my_team_state();
begin
  perform pg_temp.check((s->>'free_transfers')::int = 1, 'free transfers are not saved up');
  perform pg_temp.check((s->>'captain_id')::bigint = i.paris, 'captain carried over');
  perform pg_temp.check(s->>'vice_id' is null, 'no vice-captain');
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, null)',
    i.franzoni, i.paris, i.feller, i.vonn, i.robinson, i.zenere, i.franzoni), 'no_free_transfers');
  -- The old joker flag is ignored: still at most 1 change.
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, null, true)',
    i.franzoni, i.paris, i.feller, i.vonn, i.robinson, i.zenere, i.franzoni), 'no_free_transfers');
  -- A vice sent by an old app is not stored. (Feller back out, Hirscher in: one change.)
  s := public.save_lineup(array[i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere], i.franzoni, i.goggia);
  perform pg_temp.check((s->>'transfers_used')::int = 1, 'one change allowed');
  perform pg_temp.check(s->>'vice_id' is null and not (s->>'joker_this_round')::boolean, 'vice and joker not stored');
end $$;

-- 7. Athletes out of the price list (17/12/2026): Zenere stays in the team, Shiffrin cannot come in.
reset role;
update public.athletes set active = false where last_name in ('Zenere', 'Shiffrin');
set local role authenticated;
do $$
declare
  i t_ids := (select t from t_ids t);
  s jsonb;
begin
  s := public.save_lineup(array[i.franzoni, i.paris, i.hirscher, i.goggia, i.dellamea, i.zenere], i.paris, null);
  perform pg_temp.check((s->>'captain_id')::bigint = i.paris, 'an inactive athlete already in the team stays');
  perform pg_temp.expect_error(format('select public.save_lineup(array[%s,%s,%s,%s,%s,%s], %s, null)',
    i.franzoni, i.paris, i.hirscher, i.shiffrin, i.dellamea, i.zenere, i.paris), 'invalid_athlete');
end $$;

select 'ALL TEAM RULE TESTS PASSED' as result;
