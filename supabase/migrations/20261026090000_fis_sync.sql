-- Links to FIS data for the automatic import (phase 6) and a log of its runs.

alter table public.athletes
  add column fis_competitor_id text unique,
  -- False only for athletes who never scored World Cup points before this season
  -- (needed for the FIRST_POINTS bonus). Everyone in the starting list had points.
  add column had_wc_points_before boolean not null default true;

alter table public.races
  add column fis_race_id text unique,
  add column fis_event_id text,
  add column results_official boolean not null default false,
  add column synced_at timestamptz;

create index races_fis_event_id_idx on public.races (fis_event_id);

-- One row per run of the import, so the admin can see what happened.
create table public.sync_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  summary jsonb not null default '{}'
);

alter table public.sync_runs enable row level security;

create policy "Admins read sync runs"
  on public.sync_runs for select to authenticated
  using ((select public.is_admin()));

-- Written only by the import (service role); admins can read it.
grant select on public.sync_runs to authenticated;
grant all on public.sync_runs to service_role;
