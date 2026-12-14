-- "Points round by round" of any team (Luca, 14/12/2026): tapping the points of a team in a
-- ranking shows how many points it made in each round and with which athletes, so a result
-- like "my captain did not race" is clear to everybody.
--
-- Line-ups of other teams are private (RLS on team_members / team_rounds: owner or admin
-- only), so, like team_card, the data is read through this SECURITY DEFINER function, which
-- never reveals anything not yet locked:
--   * only rounds with round_lock_at(round) <= app_now() (same clock as the game's lock);
--   * team_rounds (captain, points) only for those rounds;
--   * members only if they joined in a locked round; a to_round in a round not yet locked
--     (a change saved for the open round) is returned as null, so the change stays hidden;
--   * no personal data (no user_id, no email).
-- The athletes' scores and results are public already: the app reads them directly.
create function public.team_points_history(p_team_id bigint)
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

  -- Latest round of the team's season already locked.
  select max(r.number) into v_last
  from public.rounds r
  where r.season = v_team.season
    and public.round_lock_at(r) <= public.app_now();

  return jsonb_build_object(
    'team_id', v_team.id,
    'name', v_team.name,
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

revoke all on function public.team_points_history(bigint) from public, anon;
grant execute on function public.team_points_history(bigint) to authenticated;
