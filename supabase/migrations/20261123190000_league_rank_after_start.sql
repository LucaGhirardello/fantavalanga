-- No league position while nobody in the league has points yet (Luca, 23/11/2026: "siamo
-- tutti a zero", and everybody was shown as 1st). my_rank is null until a team of the
-- league scores: the app then shows only how many teams there are.
create or replace function public.my_leagues()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    public.league_json(m.league_id) || jsonb_build_object(
      'my_rank', case when st.started then st.my_rank end
    )
    order by l.created_at
  ), '[]')
  from public.league_members m
  join public.leagues l on l.id = m.league_id
  cross join lateral (
    select
      max(s.rank) filter (where s.team_id = m.team_id) as my_rank,
      coalesce(bool_or(s.points <> 0), false) as started
    from public.league_standings(m.league_id) s
  ) st
  where m.team_id = public.my_team_id();
$$;
