-- Standings of a single race (Luca, 16/11/2026: the Standings tab lists races, not
-- weeks; the background follows the race's venue). Points of each team in that race:
-- its lineup's points there, the captain doubled (when he started in the round, as in
-- the round total; SPEC 3.4). The "double" bonus of two wins belongs to the whole round
-- and is not in a single race. Readable without signing in, like the other standings;
-- team names and totals only, never lineups.

create function public.race_standings(p_race_id bigint)
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  with race as (
    select x.id, x.round_id, r.number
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
    where tr.round_id = (select round_id from race)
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

revoke execute on function public.race_standings(bigint) from public, anon, authenticated;
grant execute on function public.race_standings(bigint) to anon, authenticated;
