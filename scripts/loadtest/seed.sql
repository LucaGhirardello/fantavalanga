-- Load test (L5): fake users, teams and leagues on the TEST Supabase project only.
-- Run by the "Load test" workflow (step "prepare") after all migrations and supabase/seed.sql.
-- psql variable :users (default 5000). Users are carico<N>@example.com, password in :pw.
-- Rounds before the open one become "played" with fake results, so standings and the
-- points recompute have the size of a real season at the launch.
\set ON_ERROR_STOP on

-- Safety: never on a database with real players.
do $$
begin
  if exists (select 1 from auth.users where email not like 'carico%@example.com' and email not like '%@example.test') then
    raise exception 'This database has real users: the load test runs only on the empty TEST project.';
  end if;
end $$;

create temp table lt as
select
  (select max(season) from public.rounds) as season,
  (select id from public.rounds where lock_at > now() order by number limit 1) as open_round,
  (select number from public.rounds where lock_at > now() order by number limit 1) as open_number,
  (select id from public.rounds where season = (select max(season) from public.rounds) order by number limit 1) as first_round;

-- 1. Users (password sign-in enabled, email confirmed, no email sent).
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
  'carico' || g || '@example.com', h.hash, now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from generate_series(1, :users) g
cross join (select extensions.crypt(:'pw', extensions.gen_salt('bf', 4)) as hash) h
on conflict do nothing;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like 'carico%@example.com'
  and not exists (select 1 from auth.identities i where i.user_id = u.id);

-- 2. Teams, all playing since the first round (the season's size at the launch).
insert into public.teams (user_id, name, season, first_round_id)
select u.id, 'Carico ' || split_part(substr(u.email, 7), '@', 1), lt.season, lt.first_round
from auth.users u, lt
where u.email like 'carico%@example.com'
on conflict do nothing;

-- 3. Lineups: 3 women and 3 men at most 16 each (always within 100), different per team.
insert into public.team_members (team_id, athlete_id, purchase_price, from_round)
select t.id, a.id, a.price, lt.first_round
from public.teams t
cross join lt
cross join lateral (
  (select x.id, x.price from public.athletes x where x.gender = 'F' and x.active and x.price <= 16 order by md5(x.id::text || t.id::text) limit 3)
  union all
  (select x.id, x.price from public.athletes x where x.gender = 'M' and x.active and x.price <= 16 order by md5(x.id::text || t.id::text) limit 3)
) a
where t.name like 'Carico %'
  and not exists (select 1 from public.team_members m where m.team_id = t.id);

-- Captain: the first woman of the lineup, chosen in the first round (it carries over).
insert into public.team_rounds (team_id, round_id, captain_id)
select t.id, lt.first_round, (select min(m.athlete_id) from public.team_members m where m.team_id = t.id)
from public.teams t, lt
where t.name like 'Carico %'
on conflict do nothing;

-- 4. Leagues: 30% of the teams, in leagues of 12.
create temp table lt_groups as
with picked as (
  select id, row_number() over (order by id) as rn from public.teams where name like 'Carico %' and id % 10 < 3
)
select id as team_id, (rn - 1) / 12 as g from picked;

insert into public.leagues (name, invite_code, owner_team_id, start_round_id)
select 'Lega carico ' || g, 'LT' || lpad(g::text, 4, '0'), min(team_id), (select first_round from lt)
from lt_groups group by g
on conflict do nothing;

insert into public.league_members (league_id, team_id)
select l.id, gr.team_id
from lt_groups gr join public.leagues l on l.name = 'Lega carico ' || gr.g
on conflict do nothing;

-- 5. Played rounds: races before the open round completed, with 50 fake finishers each.
update public.races r set status = 'completed', results_official = true
from public.rounds o, lt
where r.round_id = o.id and o.season = lt.season and o.number < lt.open_number and r.status = 'scheduled';

insert into public.race_results (race_id, athlete_id, bib, rank, status, run1_rank, run2_rank, gap_to_winner_ms)
select r.id, a.id, a.n, a.n, 'OK', a.n, a.n, (a.n - 1) * 137
from public.races r
join public.rounds o on o.id = r.round_id
cross join lt
cross join lateral (
  select x.id, row_number() over (order by md5(x.id::text || r.id::text))::int as n
  from public.athletes x
  where x.gender = r.gender and x.active
  limit 50
) a
where o.season = lt.season and o.number < lt.open_number and r.status = 'completed'
on conflict do nothing;

select
  (select count(*) from auth.users where email like 'carico%@example.com') as users,
  (select count(*) from public.teams where name like 'Carico %') as teams,
  (select count(*) from public.team_members m join public.teams t on t.id = m.team_id where t.name like 'Carico %') as lineup_rows,
  (select count(*) from public.leagues where name like 'Lega carico %') as leagues,
  (select count(*) from public.league_members m join public.leagues l on l.id = m.league_id where l.name like 'Lega carico %') as league_members,
  (select count(*) from public.race_results) as results,
  pg_size_pretty(pg_database_size(current_database())) as database_size;
