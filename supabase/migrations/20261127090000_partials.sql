-- X1 "Parziali dopo la prima manche" (Luca, 27/11/2026, for the MongiLeague trip of 28/11).
-- For the leagues the admin picks, a provisional league standing after the first run of
-- the two-run races (GS, SL), computed on the fly and never saved with the real points.
--
-- FIS publishes the first-run times only at the end of the race (seen at Gurgl, 22/11):
-- between the runs its page shows only the start list of the second run, the best 30 of
-- the first run in reverse order (30th first, winner last). The import now saves that
-- order (race_start_list.run2_order), and the position after the first run is taken from
-- it: position = (how many in the list) + 1 - order. Ties in the first run are not seen.

alter table public.leagues add column mostra_parziali boolean not null default false;
comment on column public.leagues.mostra_parziali is 'X1: provisional standing after the first run (admin only).';
-- Changed only by admins: leagues are written by admins (RLS) or through the owner's
-- functions, which do not touch this column.
update public.leagues set mostra_parziali = true where invite_code = 'Q7FWVU';

alter table public.race_start_list add column run2_order smallint check (run2_order > 0);
comment on column public.race_start_list.run2_order is 'X1: place in the start order of the second run (1 = starts first = 30th after run 1).';

create function public.classifica_parziale_lega(p_league_id bigint, p_race_id bigint)
returns table (team_id bigint, team_name text, foto_url text, points integer, rank integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_race public.races;
  v_round smallint;
  v_count integer;
begin
  -- A member of a league with the switch on, a two-run race without final points yet,
  -- and the second-run start order known. Otherwise nothing.
  if not public.is_league_member(p_league_id)
     or not coalesce((select l.mostra_parziali from public.leagues l where l.id = p_league_id), false) then
    return;
  end if;
  select * into v_race from public.races where id = p_race_id;
  if v_race.id is null or v_race.discipline not in ('GS', 'SL') or v_race.status = 'cancelled'
     or exists (select 1 from public.athlete_race_scores s where s.race_id = p_race_id) then
    return;
  end if;
  select count(*) into v_count from public.race_start_list s where s.race_id = p_race_id and s.run2_order is not null;
  if v_count = 0 then
    return;
  end if;
  select r.number into v_round from public.rounds r where r.id = v_race.round_id;

  return query
  with run1 as (
    -- Position after the first run; the World Cup points of that position.
    select s.athlete_id,
           (array[100, 80, 60, 50, 45, 40, 36, 32, 29, 26, 24, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
             [v_count + 1 - s.run2_order] as pts
    from public.race_start_list s
    where s.race_id = p_race_id and s.run2_order is not null
  ),
  teams as (
    select t.id, t.name, t.foto_url, fr.number as first_number,
           (select tr.captain_id from public.team_rounds tr where tr.team_id = t.id and tr.round_id = v_race.round_id) as captain_id
    from public.league_members m
    join public.teams t on t.id = m.team_id
    left join public.rounds fr on fr.id = t.first_round_id
    where m.league_id = p_league_id
  ),
  totals as (
    select tm.id, tm.name, tm.foto_url,
           coalesce(sum(case when tm.first_number is not null and tm.first_number <= v_round
                             then coalesce(r1.pts, 0) * (case when l.athlete_id = tm.captain_id then 2 else 1 end)
                             else 0 end), 0)::integer as pts
    from teams tm
    left join lateral public.lineup_at(tm.id, v_round) l on true
    left join run1 r1 on r1.athlete_id = l.athlete_id
    group by tm.id, tm.name, tm.foto_url
  )
  select x.id, x.name, x.foto_url, x.pts, (rank() over (order by x.pts desc))::integer
  from totals x
  order by 5, 2;
end;
$$;

revoke all on function public.classifica_parziale_lega(bigint, bigint) from public, anon;
grant execute on function public.classifica_parziale_lega(bigint, bigint) to authenticated;
