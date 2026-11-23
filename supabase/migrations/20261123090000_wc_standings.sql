-- Official World Cup standings (Luca, 23/11/2026): the "Coppa del Mondo" section of
-- Classifiche, women and men, overall and the four disciplines. Copied from the FIS
-- standings page by the FIS import (scripts/sync-fis.ts), which also checks them against
-- our own race results. Read by everyone, written only by the import.

create table public.wc_standings (
  season text not null,
  gender text not null check (gender in ('M', 'F')),
  discipline text not null check (discipline in ('ALL', 'DH', 'SG', 'GS', 'SL')),
  fis_competitor_id text not null,
  rank smallint not null check (rank > 0),
  points integer not null check (points >= 0),
  athlete_id integer references public.athletes (id) on delete set null,
  first_name text not null,
  last_name text not null,
  nation text not null,
  updated_at timestamptz not null default now(),
  primary key (season, gender, discipline, fis_competitor_id)
);

create index wc_standings_list_idx on public.wc_standings (season, gender, discipline, rank);

alter table public.wc_standings enable row level security;

grant select on public.wc_standings to anon, authenticated;
grant all on public.wc_standings to service_role;

create policy "World Cup standings are public"
  on public.wc_standings for select
  to anon, authenticated
  using (true);
