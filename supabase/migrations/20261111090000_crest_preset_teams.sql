-- SPEC 5b (11/11/2026)
-- A8: every team has a crest; a default one until the crest editor arrives.
-- A5: ready-made teams ("La squadra di Luca") that anyone can copy, managed by the admin.

-- Placeholder crests until Luca picks the funny set (broken skis, beer, bombardino…).
alter table public.teams
  add column crest text not null default 'valanga'
  check (crest ~ '^[a-z0-9-]{1,30}$');

comment on column public.teams.crest is 'Crest code (assets in the app); default until the editor exists.';

create table public.preset_teams (
  id bigint generated always as identity primary key,
  season text not null,
  name text not null check (char_length(name) between 2 and 40),
  athlete_ids bigint[] not null check (cardinality(athlete_ids) = 6),
  captain_id bigint,
  active boolean not null default true,
  sort smallint not null default 0,
  created_at timestamptz not null default now(),
  check (captain_id is null or captain_id = any (athlete_ids))
);

comment on table public.preset_teams is 'Ready-made teams to copy (A5); the app checks budget and 3+3 again before saving.';

alter table public.preset_teams enable row level security;

create policy "Everyone reads active preset teams"
  on public.preset_teams for select to anon, authenticated
  using (active or (select public.is_admin()));

create policy "Admins manage preset teams"
  on public.preset_teams for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.preset_teams to anon, authenticated;
grant insert, update, delete on public.preset_teams to authenticated;
