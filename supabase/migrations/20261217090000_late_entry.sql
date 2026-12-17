-- Late entry (Luca, 17/12/2026, launch on the Val Gardena / Alta Badia weekend): a team that
-- has not played yet can join the round already running. Its lineup locks 1 hour before the
-- next race of that round that has not started yet (teams.late_lock_at) and only the races
-- starting after that lock count for it; the races already run are worth 0 to it.
-- Before, such a team waited for the next round (18–23/12: 11 days without playing).
--
-- teams.late_lock_at: null for every team that joined a round before it locked (as before).

alter table public.teams add column late_lock_at timestamptz;
grant select (late_lock_at) on public.teams to anon, authenticated;

-- Start of a race for the lock: the FIS time, or 10:00 Italian time while it is unknown
-- (the same estimate as the rounds' lock, SPEC 3.6).
create function public.race_start_at(p_race public.races)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(p_race.start_time, (p_race.race_date + time '10:00') at time zone 'Europe/Rome');
$$;

-- The round a team saves its lineup for: the round running, if the team has not played yet
-- and a race of that round still starts more than 1 hour from now (or the team already
-- joined it and its own lock has not passed); otherwise the next round not locked yet.
create function public.team_open_round(p_team public.teams)
returns public.rounds
language plpgsql
stable
set search_path = ''
as $$
declare
  v_progress public.rounds := public.round_in_progress(p_team.season);
  v_first smallint;
begin
  if v_progress.id is not null then
    select number into v_first from public.rounds where id = p_team.first_round_id;
    if v_first is null or v_first > v_progress.number
       or (v_first = v_progress.number and p_team.late_lock_at > public.app_now()) then
      if v_first = v_progress.number or public.late_lock_for(v_progress) is not null then
        return v_progress;
      end if;
    end if;
  end if;
  return public.open_round(p_team.season);
end;
$$;

-- The lock of a team joining a running round now: 1 hour before its next race (null: none left).
create function public.late_lock_for(p_round public.rounds)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select min(public.race_start_at(x)) - interval '1 hour'
  from public.races x
  where x.round_id = p_round.id and x.status <> 'cancelled'
    and public.race_start_at(x) - interval '1 hour' > public.app_now();
$$;

revoke execute on function public.race_start_at(public.races) from public, anon, authenticated;
revoke execute on function public.team_open_round(public.teams) from public, anon, authenticated;
revoke execute on function public.late_lock_for(public.rounds) from public, anon, authenticated;

-- Everything the "My team" screen needs, as JSON (round chosen per team since 17/12/2026).
create or replace function public.my_team_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
  v_team public.teams;
  v_round public.rounds;
  v_progress public.rounds;
  v_first smallint;
  v_tr public.team_rounds;
  v_captain bigint;
  v_vice bigint;
  v_late boolean;
  v_lock timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;

  v_progress := public.round_in_progress(v_season);
  select * into v_team from public.teams where user_id = (select auth.uid()) and season = v_season;

  if v_team.id is null then
    -- A new team can join the running round while one of its races is still ahead.
    v_round := coalesce(
      case when v_progress.id is not null and public.late_lock_for(v_progress) is not null then v_progress end,
      public.open_round(v_season));
    return jsonb_build_object('team', null, 'round', to_jsonb(v_round));
  end if;

  v_round := public.team_open_round(v_team);
  select number into v_first from public.rounds where id = v_team.first_round_id;
  v_late := v_progress.id is not null and v_round.id = v_progress.id;
  v_lock := case when not v_late then public.round_lock_at(v_round)
                 else coalesce(case when v_first = v_round.number then v_team.late_lock_at end,
                               public.late_lock_for(v_round)) end;

  if v_round.id is not null then
    select * into v_tr from public.team_rounds where team_id = v_team.id and round_id = v_round.id;
  end if;
  -- Captain and vice carry over from the latest round that set them.
  select tr.captain_id, tr.vice_id into v_captain, v_vice
  from public.team_rounds tr join public.rounds r on r.id = tr.round_id
  where tr.team_id = v_team.id and r.number <= coalesce(v_round.number, 32767)
  order by r.number desc
  limit 1;

  return jsonb_build_object(
    'team', jsonb_build_object(
      'id', v_team.id,
      'name', v_team.name,
      'joker_used', v_team.joker_used,
      'first_round_number', v_first
    ),
    'round', case when v_round.id is null then null else jsonb_build_object(
      'id', v_round.id,
      'number', v_round.number,
      'start_date', v_round.start_date,
      'end_date', v_round.end_date,
      'lock_at', v_lock,
      'late', v_late
    ) end,
    -- Teams that already played cannot change anything while a round is running.
    'editable', v_round.id is not null
      and (v_late or v_first is null or v_first >= v_round.number or v_progress.id is null),
    'unlock_at', case when v_progress.id is null or v_late then null else public.round_unlock_at(v_progress) end,
    'lineup', coalesce((
      select jsonb_agg(jsonb_build_object('athlete_id', l.athlete_id, 'purchase_price', l.purchase_price))
      from public.lineup_at(v_team.id, coalesce(v_round.number, 32767)::smallint) l
    ), '[]'::jsonb),
    'previous_lineup', case
      when v_first is null or v_round.id is null or v_round.number <= v_first then null
      else coalesce((
        select jsonb_agg(l.athlete_id) from public.lineup_at(v_team.id, (v_round.number - 1)::smallint) l
      ), '[]'::jsonb) end,
    'captain_id', v_captain,
    'vice_id', v_vice,
    'free_transfers', case when v_round.id is null then null
                           else public.team_free_transfers(v_team.id, v_round.number) end,
    'transfers_used', coalesce(v_tr.transfers_used, 0),
    'penalty', coalesce(v_tr.penalty, 0),
    'joker_this_round', coalesce(v_tr.joker_used, false)
  );
end;
$$;

-- Saves the lineup, captain for the team's round, checking every rule (late entry: 17/12/2026).
create or replace function public.save_lineup(
  p_athlete_ids bigint[],
  p_captain_id bigint,
  p_vice_id bigint,
  p_use_joker boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
  v_team public.teams;
  v_round public.rounds;
  v_progress public.rounds;
  v_first smallint;
  v_first_id bigint;
  v_ids bigint[];
  v_count int;
  v_men int;
  v_women int;
  v_budget int;
  v_is_first boolean;
  v_used smallint := 0;
  v_free smallint;
  v_done smallint;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_team from public.teams
  where user_id = (select auth.uid()) and season = v_season
  for update;
  if v_team.id is null then
    raise exception 'no_team';
  end if;

  v_round := public.team_open_round(v_team);
  if v_round.id is null then
    raise exception 'season_over';
  end if;

  -- Teams that already played cannot change anything while a round is running.
  select id, number into v_first_id, v_first from public.rounds where id = v_team.first_round_id;
  v_progress := public.round_in_progress(v_season);
  if v_first is not null and v_first < v_round.number and v_progress.id is not null then
    raise exception 'market_closed';
  end if;

  -- 6 different active athletes, 3 men and 3 women, within 100 credits plus the
  -- team's extra ones (given by the admin, 23/11/2026).
  select array_agg(distinct x) into v_ids from unnest(p_athlete_ids) x;
  if coalesce(array_length(v_ids, 1), 0) <> 6 then
    raise exception 'six_athletes';
  end if;

  select count(*), count(*) filter (where gender = 'M'), count(*) filter (where gender = 'F')
  into v_count, v_men, v_women
  from public.athletes where id = any (v_ids) and active;
  if v_count <> 6 then
    raise exception 'invalid_athlete';
  end if;
  if v_men <> 3 or v_women <> 3 then
    raise exception 'three_and_three';
  end if;

  if p_captain_id is null or not (p_captain_id = any (v_ids)) then
    raise exception 'no_captain';
  end if;

  -- A team saved for a later round that it has not played yet moves into the running
  -- round (late entry): its rows go with it.
  if v_first is not null and v_first > v_round.number then
    update public.team_members set from_round = v_round.id where team_id = v_team.id and from_round = v_first_id;
    delete from public.team_rounds where team_id = v_team.id and round_id = v_round.id;
    update public.team_rounds set round_id = v_round.id where team_id = v_team.id and round_id = v_first_id;
    update public.teams set first_round_id = null where id = v_team.id;
    v_first := null;
  end if;

  -- Athletes already owned keep their purchase price (SPEC 3.2).
  select coalesce(sum(coalesce(l.purchase_price, a.price)), 0) into v_budget
  from public.athletes a
  left join public.lineup_at(v_team.id, v_round.number) l on l.athlete_id = a.id
  where a.id = any (v_ids);
  if v_budget > 100 + v_team.extra_budget then
    raise exception 'over_budget';
  end if;

  -- The first saved lineup decides the team's first round (SPEC 3.7); in a running round,
  -- also its own lock: 1 hour before the next race (late entry, 17/12/2026).
  if v_first is null then
    update public.teams set
      first_round_id = v_round.id,
      late_lock_at = case when v_progress.id is not null and v_round.id = v_progress.id
                          then public.late_lock_for(v_round) end
    where id = v_team.id;
    v_first := v_round.number;
  end if;
  v_is_first := v_round.number = v_first;

  -- Transfers = athletes not in last round's lineup: at most the free ones.
  if not v_is_first then
    select count(*) into v_used from unnest(v_ids) x
    where x not in (select athlete_id from public.lineup_at(v_team.id, (v_round.number - 1)::smallint));
    v_free := public.team_free_transfers(v_team.id, v_round.number);
    if v_used > v_free then
      raise exception 'no_free_transfers';
    end if;
    -- The change is final (Luca, 24/11/2026): once a transfer is saved for this round the
    -- athletes cannot change again until the next round, not even back. The captain can.
    select tr.transfers_used into v_done from public.team_rounds tr
    where tr.team_id = v_team.id and tr.round_id = v_round.id;
    if coalesce(v_done, 0) > 0
      and (select array_agg(l.athlete_id order by l.athlete_id) from public.lineup_at(v_team.id, v_round.number) l)
          is distinct from (select array_agg(x order by x) from unnest(v_ids) x) then
      raise exception 'transfer_final';
    end if;
  end if;

  -- Athletes leaving: drop rows bought for this same round, close the others.
  delete from public.team_members tm
  using public.lineup_at(v_team.id, v_round.number) l
  where tm.id = l.id and not (tm.athlete_id = any (v_ids)) and tm.from_round = v_round.id;

  update public.team_members tm set to_round = v_round.id
  from public.lineup_at(v_team.id, v_round.number) l
  where tm.id = l.id and not (tm.athlete_id = any (v_ids));

  -- Athletes joining: undo a removal made in this same window, or buy.
  update public.team_members tm set to_round = null
  where tm.team_id = v_team.id and tm.to_round = v_round.id and tm.athlete_id = any (v_ids)
    and not exists (select 1 from public.lineup_at(v_team.id, v_round.number) l where l.athlete_id = tm.athlete_id);

  insert into public.team_members (team_id, athlete_id, purchase_price, from_round)
  select v_team.id, a.id, a.price, v_round.id
  from public.athletes a
  where a.id = any (v_ids)
    and not exists (select 1 from public.lineup_at(v_team.id, v_round.number) l where l.athlete_id = a.id);

  insert into public.team_rounds (team_id, round_id, captain_id, vice_id, transfers_used, penalty, joker_used)
  values (v_team.id, v_round.id, p_captain_id, null, v_used, 0, false)
  on conflict (team_id, round_id) do update set
    captain_id = excluded.captain_id,
    vice_id = null,
    transfers_used = excluded.transfers_used,
    penalty = 0,
    joker_used = false;

  return public.my_team_state();
end;
$$;

-- Points of every team in one race: a late team only from the races after its own lock.
create or replace function public.race_standings(p_race_id bigint)
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  with race as (
    select x.id, x.round_id, r.number, public.race_start_at(x) as start_at
    from public.races x
    join public.rounds r on r.id = x.round_id
    where x.id = p_race_id and x.status = 'completed' and r.season = public.current_season()
  ),
  teams_in as (
    select tr.team_id, tr.captain_id,
      exists (
        select 1 from public.race_results rr
        join public.races y on y.id = rr.race_id
        where y.round_id = (select round_id from race) and rr.athlete_id = tr.captain_id and rr.status <> 'DNS'
      ) as captain_started
    from public.team_rounds tr
    join public.teams t on t.id = tr.team_id
    where tr.round_id = (select round_id from race)
      and not coalesce(t.first_round_id = (select round_id from race) and t.late_lock_at >= (select start_at from race), false)
  ),
  pts as (
    select ti.team_id,
      coalesce(sum(s.total * case when ti.captain_started and l.athlete_id = ti.captain_id then 2 else 1 end), 0)::integer as points
    from teams_in ti
    left join lateral public.lineup_at(ti.team_id, (select number from race)) l on true
    left join public.athlete_race_scores s on s.race_id = (select id from race) and s.athlete_id = l.athlete_id
    group by ti.team_id
  )
  select t.id, t.name, p.points, 0, 0, (rank() over (order by p.points desc, t.created_at, t.id))::integer
  from pts p
  join public.teams t on t.id = p.team_id
  order by 6;
$$;

-- Team card: a late team's lineup stays hidden until its own lock.
create or replace function public.team_card(p_team_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_team public.teams;
  v_first smallint;
  v_round public.rounds;
  v_captain bigint;
  v_lineup jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_team from public.teams where id = p_team_id;
  if v_team.id is null then
    return null;
  end if;

  select number into v_first from public.rounds where id = v_team.first_round_id;

  -- Latest round of the team's season already locked (for this team), not before its first.
  if v_first is not null then
    select r.* into v_round
    from public.rounds r
    where r.season = v_team.season
      and public.round_lock_at(r) <= public.app_now()
      and r.number >= v_first
      and not coalesce(r.id = v_team.first_round_id and v_team.late_lock_at > public.app_now(), false)
    order by r.number desc
    limit 1;
  end if;

  if v_round.id is not null then
    select tr.captain_id into v_captain
    from public.team_rounds tr join public.rounds r on r.id = tr.round_id
    where tr.team_id = v_team.id and r.number <= v_round.number
    order by r.number desc
    limit 1;

    select coalesce(jsonb_agg(jsonb_build_object(
             'athlete_id', a.id,
             'first_name', a.first_name,
             'last_name', a.last_name,
             'gender', a.gender,
             'nation', a.nation,
             'disciplines', a.disciplines,
             'price', l.purchase_price,
             'popularity', a.popularity,
             'photo_path', a.photo_path,
             'is_captain', a.id = v_captain
           ) order by (a.gender = 'F') desc, a.last_name, a.first_name), '[]'::jsonb)
    into v_lineup
    from public.lineup_at(v_team.id, v_round.number) l
    join public.athletes a on a.id = l.athlete_id;
  end if;

  return jsonb_build_object(
    'team_id', v_team.id,
    'name', v_team.name,
    'foto_url', v_team.foto_url,
    'round_number', v_round.number,
    'lineup', v_lineup
  );
end;
$$;

-- Points round by round of any team: a late team's round shows only after its own lock.
create or replace function public.team_points_history(p_team_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_team public.teams;
  v_last smallint;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_team from public.teams where id = p_team_id;
  if v_team.id is null then
    return null;
  end if;

  -- Latest round of the team's season already locked (for this team).
  select max(r.number) into v_last
  from public.rounds r
  where r.season = v_team.season
    and public.round_lock_at(r) <= public.app_now()
    and not coalesce(r.id = v_team.first_round_id and v_team.late_lock_at > public.app_now(), false);

  return jsonb_build_object(
    'team_id', v_team.id,
    'name', v_team.name,
    'first_round_id', v_team.first_round_id,
    'late_lock_at', v_team.late_lock_at,
    'team_rounds', coalesce((
      select jsonb_agg(jsonb_build_object('round_id', tr.round_id, 'captain_id', tr.captain_id, 'points', tr.points) order by r.number)
      from public.team_rounds tr join public.rounds r on r.id = tr.round_id
      where tr.team_id = v_team.id and r.number <= v_last
    ), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'athlete_id', m.athlete_id,
               'first_name', a.first_name,
               'last_name', a.last_name,
               'nation', a.nation,
               'from_round', m.from_round,
               'to_round', case when rt.number <= v_last then m.to_round end
             ) order by rf.number, a.last_name)
      from public.team_members m
      join public.athletes a on a.id = m.athlete_id
      join public.rounds rf on rf.id = m.from_round
      left join public.rounds rt on rt.id = m.to_round
      where m.team_id = v_team.id and rf.number <= v_last
    ), '[]'::jsonb),
    'bonuses', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'points', b.points, 'reason', b.reason, 'created_at', b.created_at) order by b.created_at)
      from public.team_bonuses b
      where b.team_id = v_team.id
    ), '[]'::jsonb)
  );
end;
$$;
