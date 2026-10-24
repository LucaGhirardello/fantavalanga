-- Rule change decided by Luca (25/10/2026):
--   * no paid extra transfers: beyond the free ones you can only use the joker;
--   * the joker resets the free transfers (unused ones are lost).
-- team_rounds.penalty stays in the table but is now always 0.

create or replace function public.team_free_transfers(p_team_id bigint, p_round_number smallint)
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
    -- Using the joker resets the saved transfers.
    v_leftover := case when coalesce(v_joker, false) then 0
                       else greatest(0, v_free - coalesce(v_used, 0)) end;
  end loop;
  return v_free;
end;
$$;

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
  v_ids bigint[];
  v_count int;
  v_men int;
  v_women int;
  v_budget int;
  v_is_first boolean;
  v_joker boolean;
  v_used smallint := 0;
  v_free smallint;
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

  -- Transfers = athletes not in last round's lineup. Beyond the free ones
  -- only the joker allows more (no paid extra transfers).
  if not v_is_first then
    select count(*) into v_used from unnest(v_ids) x
    where x not in (select athlete_id from public.lineup_at(v_team.id, (v_round.number - 1)::smallint));
    v_free := public.team_free_transfers(v_team.id, v_round.number);
    if not v_joker and v_used > v_free then
      raise exception 'no_free_transfers';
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
  values (v_team.id, v_round.id, p_captain_id, p_vice_id, v_used, 0, v_joker)
  on conflict (team_id, round_id) do update set
    captain_id = excluded.captain_id,
    vice_id = excluded.vice_id,
    transfers_used = excluded.transfers_used,
    penalty = 0,
    joker_used = excluded.joker_used;

  update public.teams set joker_used = exists (
    select 1 from public.team_rounds where team_id = v_team.id and joker_used
  ) where id = v_team.id;

  return public.my_team_state();
end;
$$;

-- "create or replace" keeps the existing grants; restated here for clarity.
revoke execute on function public.team_free_transfers(bigint, smallint) from public, anon, authenticated;
revoke execute on function public.save_lineup(bigint[], bigint, bigint, boolean) from public, anon;
grant execute on function public.save_lineup(bigint[], bigint, bigint, boolean) to authenticated;
