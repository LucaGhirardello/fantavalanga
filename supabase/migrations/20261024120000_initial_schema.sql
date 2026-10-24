-- Initial schema for skigame (SPEC section 4).
-- "Automatically expose new tables" is off in this project: every table below
-- gets explicit GRANTs and explicit RLS policies.
--
-- Access model:
--   * Game data (athletes, calendar, results, scores) is readable by everyone;
--     only admins write it.
--   * Users can create their own team and rename it. Lineup, captain and
--     transfers (team_members, team_rounds) are changed only through
--     server-side functions added in phase 5, which enforce the rules
--     (budget, 3+3, lock, transfers). Same for leagues in phase 7.

-- ---------------------------------------------------------------------------
-- Profiles and roles
-- ---------------------------------------------------------------------------

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- Creates the profile when a user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Game data (admin-managed)
-- ---------------------------------------------------------------------------

create table public.athletes (
  id bigint generated always as identity primary key,
  fis_code text unique,
  first_name text not null,
  last_name text not null,
  gender text not null check (gender in ('M', 'F')),
  nation char(3) not null,
  disciplines text[] not null default '{}'
    check (disciplines <@ array['SL', 'GS', 'SG', 'DH']),
  price smallint not null check (price between 5 and 35),
  prev_season_points integer not null default 0 check (prev_season_points >= 0),
  price_note text,
  active boolean not null default true
);

create table public.rounds (
  id bigint generated always as identity primary key,
  season text not null,
  number smallint not null check (number > 0),
  start_date date not null,
  end_date date not null,
  lock_at timestamptz,
  status text not null default 'open' check (status in ('open', 'locked', 'completed')),
  unique (season, number),
  check (end_date >= start_date)
);

create table public.races (
  id bigint generated always as identity primary key,
  round_id bigint not null references public.rounds (id),
  race_date date not null,
  start_time timestamptz,
  location text not null,
  country char(3) not null,
  discipline text not null check (discipline in ('SL', 'GS', 'SG', 'DH')),
  gender text not null check (gender in ('M', 'F')),
  is_world_champs boolean not null default false,
  is_finals boolean not null default false,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'cancelled'))
);
create index races_round_id_idx on public.races (round_id);

create table public.race_results (
  race_id bigint not null references public.races (id) on delete cascade,
  athlete_id bigint not null references public.athletes (id),
  bib smallint,
  rank smallint check (rank > 0),
  status text not null check (status in ('OK', 'DNF', 'DNS', 'DSQ', 'DNQ_RUN2')),
  run1_rank smallint,
  run2_rank smallint,
  gap_to_winner_ms integer check (gap_to_winner_ms >= 0),
  injury_dnf boolean not null default false,
  career_first_points boolean not null default false,
  primary key (race_id, athlete_id),
  check (status <> 'OK' or rank is not null)
);
create index race_results_athlete_id_idx on public.race_results (athlete_id);

create table public.jury_bonuses (
  id bigint generated always as identity primary key,
  race_id bigint not null references public.races (id) on delete cascade,
  athlete_id bigint not null references public.athletes (id),
  code text not null check (code in (
    'SHOEY', 'SAMBA', 'ITALIAN_INTERVIEW', 'NO_POLE', 'SNOW_ANGEL',
    'PODIUM_JUMP', 'SKIS_UP', 'FAN_GIFT', 'SPECIAL_HELMET'
  )),
  points smallint not null check (points > 0),
  evidence_url text not null,
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index jury_bonuses_race_id_idx on public.jury_bonuses (race_id);
create index jury_bonuses_athlete_id_idx on public.jury_bonuses (athlete_id);

-- Computed by the scoring module (phase 6); never edited by hand.
create table public.athlete_race_scores (
  race_id bigint not null references public.races (id) on delete cascade,
  athlete_id bigint not null references public.athletes (id),
  base smallint not null default 0,
  bonus smallint not null default 0,
  malus smallint not null default 0,
  total smallint not null default 0,
  breakdown jsonb not null default '[]',
  computed_at timestamptz not null default now(),
  primary key (race_id, athlete_id)
);
create index athlete_race_scores_athlete_id_idx on public.athlete_race_scores (athlete_id);

-- ---------------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------------

create table public.teams (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 30),
  season text not null,
  first_round_id bigint references public.rounds (id),
  free_transfers smallint not null default 1 check (free_transfers between 0 and 2),
  joker_used boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, season)
);
create index teams_first_round_id_idx on public.teams (first_round_id);

create table public.team_members (
  id bigint generated always as identity primary key,
  team_id bigint not null references public.teams (id) on delete cascade,
  athlete_id bigint not null references public.athletes (id),
  purchase_price smallint not null,
  from_round bigint not null references public.rounds (id),
  to_round bigint references public.rounds (id)
);
create index team_members_team_id_idx on public.team_members (team_id);
create index team_members_athlete_id_idx on public.team_members (athlete_id);
create index team_members_from_round_idx on public.team_members (from_round);
create index team_members_to_round_idx on public.team_members (to_round);

create table public.team_rounds (
  team_id bigint not null references public.teams (id) on delete cascade,
  round_id bigint not null references public.rounds (id),
  captain_id bigint references public.athletes (id),
  vice_id bigint references public.athletes (id),
  transfers_used smallint not null default 0,
  penalty smallint not null default 0,
  points integer not null default 0,
  primary key (team_id, round_id)
);
create index team_rounds_round_id_idx on public.team_rounds (round_id);
create index team_rounds_captain_id_idx on public.team_rounds (captain_id);
create index team_rounds_vice_id_idx on public.team_rounds (vice_id);

-- ---------------------------------------------------------------------------
-- Leagues
-- ---------------------------------------------------------------------------

create table public.leagues (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 2 and 40),
  invite_code text not null unique,
  owner_team_id bigint not null references public.teams (id) on delete cascade,
  start_round_id bigint not null references public.rounds (id),
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index leagues_owner_team_id_idx on public.leagues (owner_team_id);
create index leagues_start_round_id_idx on public.leagues (start_round_id);

create table public.league_members (
  league_id bigint not null references public.leagues (id) on delete cascade,
  team_id bigint not null references public.teams (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, team_id)
);
create index league_members_team_id_idx on public.league_members (team_id);

-- True when the current user owns the team.
create function public.owns_team(p_team_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teams
    where id = p_team_id and user_id = (select auth.uid())
  );
$$;

-- True when the current user's team belongs to the league.
create function public.is_league_member(p_league_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.league_members lm
    join public.teams t on t.id = lm.team_id
    where lm.league_id = p_league_id and t.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.owns_team(bigint) from public;
revoke execute on function public.is_league_member(bigint) from public;
grant execute on function public.owns_team(bigint) to authenticated;
grant execute on function public.is_league_member(bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.athletes enable row level security;
alter table public.rounds enable row level security;
alter table public.races enable row level security;
alter table public.race_results enable row level security;
alter table public.jury_bonuses enable row level security;
alter table public.athlete_race_scores enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_rounds enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;

-- Profiles: display names are public (standings); users edit only their own name.
create policy "Profiles are readable by everyone"
  on public.profiles for select to anon, authenticated using (true);
create policy "Users update their own profile"
  on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Admins update any profile"
  on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Game data: readable by everyone, written by admins only.
create policy "Athletes are readable by everyone"
  on public.athletes for select to anon, authenticated using (true);
create policy "Admins manage athletes"
  on public.athletes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Rounds are readable by everyone"
  on public.rounds for select to anon, authenticated using (true);
create policy "Admins manage rounds"
  on public.rounds for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Races are readable by everyone"
  on public.races for select to anon, authenticated using (true);
create policy "Admins manage races"
  on public.races for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Race results are readable by everyone"
  on public.race_results for select to anon, authenticated using (true);
create policy "Admins manage race results"
  on public.race_results for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Jury bonuses are readable by everyone"
  on public.jury_bonuses for select to anon, authenticated using (true);
create policy "Admins manage jury bonuses"
  on public.jury_bonuses for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Athlete scores are readable by everyone"
  on public.athlete_race_scores for select to anon, authenticated using (true);
create policy "Admins manage athlete scores"
  on public.athlete_race_scores for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Teams: names and existence are public (standings); one team per user per season.
create policy "Teams are readable by everyone"
  on public.teams for select to anon, authenticated using (true);
create policy "Users create their own team"
  on public.teams for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users rename their own team"
  on public.teams for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Admins manage teams"
  on public.teams for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Lineups and captain choices: visible to the owner and admins only for now.
-- Writes go through phase-5 functions; admins can fix data by hand.
create policy "Owners read their team members"
  on public.team_members for select to authenticated
  using ((select public.owns_team(team_id)) or (select public.is_admin()));
create policy "Admins manage team members"
  on public.team_members for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Owners read their team rounds"
  on public.team_rounds for select to authenticated
  using ((select public.owns_team(team_id)) or (select public.is_admin()));
create policy "Admins manage team rounds"
  on public.team_rounds for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Leagues: visible to their members (invite codes stay private).
create policy "Members read their leagues"
  on public.leagues for select to authenticated
  using ((select public.is_league_member(id)) or (select public.is_admin()));
create policy "Admins manage leagues"
  on public.leagues for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Members read their league memberships"
  on public.league_members for select to authenticated
  using ((select public.is_league_member(league_id)) or (select public.is_admin()));
create policy "Admins manage league memberships"
  on public.league_members for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Grants (tables are not exposed automatically)
-- ---------------------------------------------------------------------------

-- Public read access.
grant select on
  public.profiles, public.athletes, public.rounds, public.races,
  public.race_results, public.jury_bonuses, public.athlete_race_scores,
  public.teams
  to anon, authenticated;

-- Signed-in users: RLS decides which rows they can see.
grant select on
  public.team_members, public.team_rounds, public.leagues, public.league_members
  to authenticated;

-- Column-level grants keep users from changing roles or game counters.
grant update (display_name) on public.profiles to authenticated;
grant insert (name, season) on public.teams to authenticated;
grant update (name) on public.teams to authenticated;

-- Admin writes (RLS restricts them to admins).
grant insert, update, delete on
  public.athletes, public.rounds, public.races, public.race_results,
  public.jury_bonuses, public.athlete_race_scores,
  public.team_members, public.team_rounds, public.leagues, public.league_members
  to authenticated;
grant delete on public.teams to authenticated;

-- Server-side code (edge functions) uses the service role, which bypasses RLS.
grant all on all tables in schema public to service_role;
