-- Super Lega with the league photo (Luca, 11/12/2026): the same rows as before plus
-- foto_url, shown as the league's rounded square (null: initials on blue). Needs
-- 20261209090000_league_photo.sql (leagues.foto_url). The return type changes, so the
-- function is dropped and created again, with the same grants.

drop function public.super_league_standings();

create function public.super_league_standings()
returns table (league_id bigint, league_name text, members integer, points numeric, rank integer, foto_url text)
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
      l.foto_url,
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
    (rank() over (order by s.average desc, s.members desc, s.created_at, s.id))::integer,
    s.foto_url
  from scored s
  order by 5;
$$;

revoke execute on function public.super_league_standings() from public;
grant execute on function public.super_league_standings() to anon, authenticated;
