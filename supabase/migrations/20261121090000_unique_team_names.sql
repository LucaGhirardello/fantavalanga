-- Unique team names (decided with Luca on 21/11/2026).
-- Two teams of the same season cannot have the same name; capitals and spaces do not
-- count, so "valanga rosa", "Valanga Rosa" and "ValangaRosa" are the same name.
-- Whoever picks a taken name is told "Nome già preso" and gets free alternatives.
-- Apply after the existing duplicates are renamed (the unique index refuses them).

-- The comparison key of a name: lower case, no spaces.
create function public.team_name_key(p_name text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select lower(regexp_replace(coalesce(p_name, ''), '\s+', '', 'g'));
$$;

create unique index teams_season_name_key_idx on public.teams (season, public.team_name_key(name));

-- Is the name free this season (for the signed-in user's own team it counts as free),
-- and if not, up to three free names that look like it.
create function public.team_name_check(p_name text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_base text;
  v_try text;
  v_out text[] := '{}';
  v_taken boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  v_taken := exists (
    select 1 from public.teams t
    where t.season = v_season
      and public.team_name_key(t.name) = public.team_name_key(v_name)
      and t.user_id <> (select auth.uid())
  );
  if not v_taken or char_length(v_name) < 2 then
    return jsonb_build_object('taken', false, 'suggestions', '[]'::jsonb);
  end if;
  -- Numbers first (as in "Valanga Rosa 2"), then a few ski words.
  foreach v_try in array array['2', '3', '4', '5', '6', '7', '8', '9', 'Ski Team', 'Sci Club', 'Racing'] loop
    v_base := left(v_name, 30 - char_length(v_try) - 1);
    v_try := rtrim(v_base) || ' ' || v_try;
    if not exists (
      select 1 from public.teams t
      where t.season = v_season and public.team_name_key(t.name) = public.team_name_key(v_try)
    ) then
      v_out := v_out || v_try;
    end if;
    exit when cardinality(v_out) >= 3;
  end loop;
  return jsonb_build_object('taken', true, 'suggestions', to_jsonb(v_out));
end;
$$;

revoke all on function public.team_name_check(text) from public, anon;
grant execute on function public.team_name_check(text) to authenticated;
grant execute on function public.team_name_key(text) to anon, authenticated;

-- create_team: same rules as before plus the free name. Spaces inside the name are
-- tidied (one space between words), so "Valanga   Rosa" is saved as "Valanga Rosa".
create or replace function public.create_team(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if exists (select 1 from public.teams where user_id = (select auth.uid()) and season = v_season) then
    raise exception 'team_exists';
  end if;
  if char_length(v_name) not between 2 and 30 then
    raise exception 'invalid_name';
  end if;
  if exists (
    select 1 from public.teams
    where season = v_season and public.team_name_key(name) = public.team_name_key(v_name)
  ) then
    raise exception 'name_taken';
  end if;
  begin
    insert into public.teams (user_id, name, season) values ((select auth.uid()), v_name, v_season);
  exception when unique_violation then
    -- Someone took the same name a moment ago.
    raise exception 'name_taken';
  end;
  return public.my_team_state();
end;
$$;
