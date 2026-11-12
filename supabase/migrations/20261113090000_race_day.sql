-- SPEC 5b, wave 2 (B7 and C1): what the Races tab and the "Oggi" card need.
--   * the start list of a race (bib numbers), read from FIS the day before;
--   * the start of the second run (slalom and giant slalom);
--   * where to watch the race: channel and link to the live page, typed by the admin.

alter table public.races
  add column run2_time timestamptz,
  add column watch_channel text check (char_length(watch_channel) <= 40),
  add column watch_url text check (watch_url ~ '^https://\S+$' and char_length(watch_url) <= 300);

comment on column public.races.run2_time is 'Start of the second run (SL and GS), from FIS.';
comment on column public.races.watch_url is 'Link to the live page (e.g. RaiPlay), typed by the admin. Only a link.';

create table public.race_start_list (
  race_id bigint not null references public.races (id) on delete cascade,
  athlete_id bigint not null references public.athletes (id),
  bib smallint not null check (bib > 0),
  primary key (race_id, athlete_id)
);
create index race_start_list_athlete_id_idx on public.race_start_list (athlete_id);

comment on table public.race_start_list is 'Start list of a race (first run), written by the FIS import; kept after the race.';

alter table public.race_start_list enable row level security;

create policy "Start lists are readable by everyone"
  on public.race_start_list for select to anon, authenticated using (true);
create policy "Admins manage start lists"
  on public.race_start_list for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.race_start_list to anon, authenticated;
grant insert, update, delete on public.race_start_list to authenticated;
grant all on public.race_start_list to service_role;
