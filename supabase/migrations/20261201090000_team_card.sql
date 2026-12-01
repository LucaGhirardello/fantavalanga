-- "Team card": tapping a team in any ranking or list shows its photo, name and the line-up
-- of the round currently in play (the latest round whose lock time has passed).
--
-- Line-ups of other teams are private (RLS on team_members / team_rounds: owner or admin
-- only), so the card is read through this SECURITY DEFINER function, which never reveals
-- anything not yet locked:
--   * only rounds with round_lock_at(round) <= app_now() are considered (same clock as the
--     game's lock), so changes saved for the open round stay hidden until it locks;
--   * before the team's first round locks, "lineup" is null and "round_number" is null;
--   * no personal data is returned (no user_id, no email).
-- The line-up is lineup_at(team, round number), i.e. the members valid in that round
-- (from_round <= round < to_round). The captain is the one set by the latest team_rounds
-- row up to that round (it carries over, like in my_team_state), and only if still in the
-- line-up.
create function public.team_card(p_team_id bigint)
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

  -- Latest round of the team's season already locked, and not before the team's first round.
  if v_first is not null then
    select r.* into v_round
    from public.rounds r
    where r.season = v_team.season
      and public.round_lock_at(r) <= public.app_now()
      and r.number >= v_first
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

revoke all on function public.team_card(bigint) from public, anon;
grant execute on function public.team_card(bigint) to authenticated;
