-- Team creation and lineup management (SPEC 3.1, 3.4, 3.6, 3.7).
-- Users never write team_members / team_rounds directly: they call the
-- functions below, which enforce every rule on the server.
--
-- Vocabulary:
--   open round   = the first round whose lock time has not passed yet; it is
--                  the round that saved changes apply to.
--   in progress  = a round between its lock and the end of its last race day;
--                  teams that already played a round cannot change anything.

alter table public.team_rounds
  add column joker_used boolean not null default false;

-- Current time; tests can pin it with: set local app.now = '2026-11-01 12:00+01'.
create function public.app_now()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(current_setting('app.now', true), '')::timestamptz, now());
$$;

create function public.current_season()
returns text
language sql
stable
set search_path = ''
as $$
  select max(season) from public.rounds;
$$;

-- Lock time; rounds without one lock at the start of their Monday.
create function public.round_lock_at(p_round public.rounds)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(p_round.lock_at, (p_round.start_date::timestamp at time zone 'Europe/Rome'));
$$;

-- Changes reopen after the last race day (midnight, Italian time).
create function public.round_unlock_at(p_round public.rounds)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select (coalesce(
    (select max(race_date) from public.races where round_id = p_round.id and status <> 'cancelled'),
    p_round.end_date
  ) + 1)::timestamp at time zone 'Europe/Rome';
$$;

create function public.open_round(p_season text)
returns public.rounds
language sql
stable
set search_path = ''
as $$
  select r.* from public.rounds r
  where r.season = p_season and public.round_lock_at(r) > public.app_now()
  order by r.number
  limit 1;
$$;

create function public.round_in_progress(p_season text)
returns public.rounds
language sql
stable
set search_path = ''
as $$
  select r.* from public.rounds r
  where r.season = p_season
    and public.round_lock_at(r) <= public.app_now()
    and public.round_unlock_at(r) > public.app_now()
  order by r.number
  limit 1;
$$;

-- Athletes in a team's lineup for a given round number.
create function public.lineup_at(p_team_id bigint, p_round_number smallint)
returns setof public.team_members
language sql
stable
set search_path = ''
as $$
  select tm.* from public.team_members tm
  join public.rounds f on f.id = tm.from_round
  left join public.rounds t on t.id = tm.to_round
  where tm.team_id = p_team_id
    and f.number <= p_round_number
    and (t.id is null or t.number > p_round_number);
$$;

-- Free transfers for a round: 1 per week, saved up to 2 (SPEC 3.6).
-- Null means unlimited (the team's first round).
create function public.team_free_transfers(p_team_id bigint, p_round_number smallint)
returns smallint
language plpgsql
stable
set search_path = ''
as $$
declare
  v_season text;
  v_first smallint;
  v_free smallint := 0;
  v_leftover smallint := 0;
  v_used smallint;
  v_joker boolean;
begin
  select t.season, r.number into v_season, v_first
  from public.teams t left join public.rounds r on r.id = t.first_round_id
  where t.id = p_team_id;

  if v_first is null or p_round_number <= v_first then
    return null;
  end if;

  for n in (v_first + 1)..p_round_number loop
    v_free := least(2, 1 + v_leftover);
    exit when n = p_round_number;
    select tr.transfers_used, tr.joker_used into v_used, v_joker
    from public.team_rounds tr join public.rounds r on r.id = tr.round_id
    where tr.team_id = p_team_id and r.season = v_season and r.number = n;
    -- A joker round does not use up the free transfers.
    v_leftover := case when coalesce(v_joker, false) then v_free
                       else greatest(0, v_free - coalesce(v_used, 0)) end;
  end loop;
  return v_free;
end;
$$;

-- Everything the "My team" screen needs, as JSON.
create function public.my_team_state()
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
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;

  v_round := public.open_round(v_season);
  v_progress := public.round_in_progress(v_season);
  select * into v_team from public.teams where user_id = (select auth.uid()) and season = v_season;

  if v_team.id is null then
    return jsonb_build_object('team', null, 'round', to_jsonb(v_round));
  end if;

  select number into v_first from public.rounds where id = v_team.first_round_id;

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
      'lock_at', public.round_lock_at(v_round)
    ) end,
    -- Teams that already played cannot change anything while a round is running.
    'editable', v_round.id is not null
      and (v_first is null or v_first >= v_round.number or v_progress.id is null),
    'unlock_at', case when v_progress.id is null then null else public.round_unlock_at(v_progress) end,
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

create function public.create_team(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if exists (select 1 from public.teams where user_id = (select auth.uid()) and season = v_season) then
    raise exception 'team_exists';
  end if;
  if char_length(trim(p_name)) not between 2 and 30 then
    raise exception 'invalid_name';
  end if;
  insert into public.teams (user_id, name, season) values ((select auth.uid()), trim(p_name), v_season);
  return public.my_team_state();
end;
$$;

-- Saves the lineup, captain and vice for the open round, checking every rule.
create function public.save_lineup(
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
  v_ids bigint[];
  v_count int;
  v_men int;
  v_women int;
  v_budget int;
  v_is_first boolean;
  v_joker boolean;
  v_used smallint := 0;
  v_free smallint;
  v_penalty smallint := 0;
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

  v_round := public.open_round(v_season);
  if v_round.id is null then
    raise exception 'season_over';
  end if;

  -- Teams that already played cannot change anything while a round is running.
  select number into v_first from public.rounds where id = v_team.first_round_id;
  v_progress := public.round_in_progress(v_season);
  if v_first is not null and v_first < v_round.number and v_progress.id is not null then
    raise exception 'market_closed';
  end if;

  -- 6 different active athletes, 3 men and 3 women, within 100 credits.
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

  -- Athletes already owned keep their purchase price (SPEC 3.2).
  select coalesce(sum(coalesce(l.purchase_price, a.price)), 0) into v_budget
  from public.athletes a
  left join public.lineup_at(v_team.id, v_round.number) l on l.athlete_id = a.id
  where a.id = any (v_ids);
  if v_budget > 100 then
    raise exception 'over_budget';
  end if;

  if p_captain_id is null or p_vice_id is null or p_captain_id = p_vice_id
     or not (p_captain_id = any (v_ids)) or not (p_vice_id = any (v_ids)) then
    raise exception 'captain_vice';
  end if;

  -- The first saved lineup decides the team's first round (SPEC 3.7).
  if v_first is null then
    update public.teams set first_round_id = v_round.id where id = v_team.id;
    v_first := v_round.number;
  end if;
  v_is_first := v_round.number = v_first;

  v_joker := coalesce(p_use_joker, false) and not v_is_first;
  if v_joker and v_team.joker_used and not coalesce((
    select joker_used from public.team_rounds where team_id = v_team.id and round_id = v_round.id
  ), false) then
    raise exception 'joker_used';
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

  -- Transfers = athletes not in last round's lineup; extra ones cost 10 points.
  if not v_is_first then
    select count(*) into v_used from unnest(v_ids) x
    where x not in (select athlete_id from public.lineup_at(v_team.id, (v_round.number - 1)::smallint));
    v_free := public.team_free_transfers(v_team.id, v_round.number);
    if not v_joker then
      v_penalty := greatest(0, v_used - v_free) * -10;
    end if;
  end if;

  insert into public.team_rounds (team_id, round_id, captain_id, vice_id, transfers_used, penalty, joker_used)
  values (v_team.id, v_round.id, p_captain_id, p_vice_id, v_used, v_penalty, v_joker)
  on conflict (team_id, round_id) do update set
    captain_id = excluded.captain_id,
    vice_id = excluded.vice_id,
    transfers_used = excluded.transfers_used,
    penalty = excluded.penalty,
    joker_used = excluded.joker_used;

  update public.teams set joker_used = exists (
    select 1 from public.team_rounds where team_id = v_team.id and joker_used
  ) where id = v_team.id;

  return public.my_team_state();
end;
$$;

-- Helpers are internal; only the three entry points are callable from the app.
revoke execute on function public.app_now() from public, anon, authenticated;
revoke execute on function public.current_season() from public, anon, authenticated;
revoke execute on function public.round_lock_at(public.rounds) from public, anon, authenticated;
revoke execute on function public.round_unlock_at(public.rounds) from public, anon, authenticated;
revoke execute on function public.open_round(text) from public, anon, authenticated;
revoke execute on function public.round_in_progress(text) from public, anon, authenticated;
revoke execute on function public.lineup_at(bigint, smallint) from public, anon, authenticated;
revoke execute on function public.team_free_transfers(bigint, smallint) from public, anon, authenticated;
revoke execute on function public.my_team_state() from public, anon;
revoke execute on function public.create_team(text) from public, anon;
revoke execute on function public.save_lineup(bigint[], bigint, bigint, boolean) from public, anon;
grant execute on function public.my_team_state() to authenticated;
grant execute on function public.create_team(text) to authenticated;
grant execute on function public.save_lineup(bigint[], bigint, bigint, boolean) to authenticated;
