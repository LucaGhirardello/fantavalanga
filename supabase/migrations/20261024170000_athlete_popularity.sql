-- Popularity (Wikipedia page views over the last 12 months) to list the best-known
-- athletes first, plus natural keys so seed data can be re-applied without duplicates.

alter table public.athletes
  add column popularity integer not null default 0 check (popularity >= 0);

create index athletes_popularity_idx on public.athletes (popularity desc);

alter table public.athletes
  add constraint athletes_name_gender_key unique (first_name, last_name, gender);

alter table public.races
  add constraint races_natural_key unique (race_date, gender, discipline, location);
