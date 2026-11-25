-- The weekly change is final (Luca, 24/11/2026): after the team's first round, a change
-- of athletes saved for a round cannot be undone or redone until the next round. Before
-- the first round changes stay unlimited; the captain can always be changed until the lock.
-- Same function as in 20261123150000_admin_team_extras.sql, plus the 'transfer_final' check.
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

  -- Athletes already owned keep their purchase price (SPEC 3.2).
  select coalesce(sum(coalesce(l.purchase_price, a.price)), 0) into v_budget
  from public.athletes a
  left join public.lineup_at(v_team.id, v_round.number) l on l.athlete_id = a.id
  where a.id = any (v_ids);
  if v_budget > 100 + v_team.extra_budget then
    raise exception 'over_budget';
  end if;

  if p_captain_id is null or not (p_captain_id = any (v_ids)) then
    raise exception 'no_captain';
  end if;

  -- The first saved lineup decides the team's first round (SPEC 3.7).
  if v_first is null then
    update public.teams set first_round_id = v_round.id where id = v_team.id;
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
