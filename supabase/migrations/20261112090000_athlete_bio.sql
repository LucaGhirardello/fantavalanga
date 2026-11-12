-- SPEC 5b, A2: data for the athlete card, filled by a weekly import from public
-- sources (FIS biography, podiums and cups pages; Wikidata for the height).
-- Missing data stay null and the card does not show them.

alter table public.athletes
  add column birth_date date,
  add column height_cm smallint check (height_cm between 120 and 230),
  add column skis text check (char_length(skis) <= 40),
  add column wc_first_season smallint,
  add column wc_wins smallint,
  add column wc_podiums smallint,
  add column wc_best_rank smallint,
  add column crystal_globes smallint,
  add column wsc_medals smallint[] check (cardinality(wsc_medals) = 3),
  add column owg_medals smallint[] check (cardinality(owg_medals) = 3),
  add column bio_updated_at timestamptz;

comment on column public.athletes.wc_first_season is 'First season with a World Cup ranking (2008 = 2007/08).';
comment on column public.athletes.wsc_medals is 'World Championships individual medals: gold, silver, bronze.';
comment on column public.athletes.owg_medals is 'Olympic individual medals: gold, silver, bronze.';
-- The athletes table is already readable by everyone (select granted to anon and
-- authenticated); the import writes with the secret key.
