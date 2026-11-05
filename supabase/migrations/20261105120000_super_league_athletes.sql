-- Super Lega (standings of the leagues) and athlete standings (phase 7, app
-- structure modelled on FantaSanremo's, decided by Luca on 05/11/2026).
--
-- Super Lega: every league of the current season with at least 3 teams; its
-- score is the average of its teams' points from the league's start round
-- (the same points as its own standings). Ties: more teams, then created first.
-- Only league names and averages are shown, never invite codes or lineups.

create function public.super_league_standings()
returns table (league_id bigint, league_name text, members integer, points numeric, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  with leagues as (
    select
      l.id,
      l.name,
      l.created_at,
      r.number as start_number,
      (select count(*) from public.league_members m where m.league_id = l.id)::integer as members
    from public.leagues l
    join public.rounds r on r.id = l.start_round_id
    where r.season = public.current_season()
  ),
  scored as (
    select
      l.*,
      coalesce((
        select round(avg(s.points)::numeric, 1)
        from public.rank_teams(
          array(
            select x.id from public.rounds x
            where x.id = any(public.played_round_ids(public.current_season())) and x.number >= l.start_number
          ),
          array(select m.team_id from public.league_members m where m.league_id = l.id)
        ) s
      ), 0) as average
    from leagues l
    where l.members >= 3
  )
  select
    s.id,
    s.name,
    s.members,
    s.average,
    (rank() over (order by s.average desc, s.members desc, s.created_at, s.id))::integer
  from scored s
  order by 5;
$$;

-- Athletes by fantasy points (bonus and malus included, captain excluded) in the
-- current season, or in one round. Only athletes who scored something.
create function public.athlete_standings(p_round_number smallint default null)
returns table (
  athlete_id bigint,
  first_name text,
  last_name text,
  nation text,
  gender text,
  price smallint,
  points integer,
  races integer,
  rank integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with races as (
    select x.id from public.races x
    join public.rounds r on r.id = x.round_id
    where r.season = public.current_season()
      and (p_round_number is null or r.number = p_round_number)
  ),
  totals as (
    select s.athlete_id, sum(s.total)::integer as points, count(*)::integer as races
    from public.athlete_race_scores s
    where s.race_id in (select id from races)
    group by s.athlete_id
  )
  select
    a.id,
    a.first_name,
    a.last_name,
    a.nation::text,
    a.gender,
    a.price,
    t.points,
    t.races,
    (rank() over (order by t.points desc))::integer
  from totals t
  join public.athletes a on a.id = t.athlete_id
  order by 9, a.last_name;
$$;

revoke execute on function public.super_league_standings() from public;
revoke execute on function public.athlete_standings(smallint) from public;
grant execute on function public.super_league_standings() to anon, authenticated;
grant execute on function public.athlete_standings(smallint) to anon, authenticated;
