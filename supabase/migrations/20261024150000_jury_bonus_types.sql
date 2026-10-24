-- Jury bonus catalog editable by the admin during the season (SPEC 3.5).
-- Awarded bonuses keep the points they had when awarded (jury_bonuses.points).

create table public.jury_bonus_types (
  code text primary key check (code ~ '^[A-Z][A-Z0-9_]*$'),
  label text not null check (char_length(label) between 2 and 60),
  description text not null default '',
  points smallint not null check (points between 1 and 15),
  active boolean not null default true,
  sort_order smallint not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.jury_bonus_types (code, label, description, points, sort_order) values
  ('SHOEY', 'Shoey', 'Beve lo spumante dallo scarpone sul podio', 15, 1),
  ('SAMBA', 'Balletto', 'Balletto al traguardo o sul podio', 10, 2),
  ('ITALIAN_INTERVIEW', 'Intervista in italiano', 'Atleta straniero fa l''intervista in italiano', 10, 3),
  ('NO_POLE', 'Senza bastoncino', 'Arriva senza un bastoncino ed entra a punti', 10, 4),
  ('SNOW_ANGEL', 'Angelo nella neve', 'Si sdraia nella neve al traguardo', 5, 5),
  ('PODIUM_JUMP', 'Salto sul podio', 'Sale sul podio con un salto', 5, 6),
  ('SKIS_UP', 'Sci al cielo', 'Alza gli sci sopra la testa al traguardo', 5, 7),
  ('FAN_GIFT', 'Regalo ai tifosi', 'Lancia occhiali, guanti o pettorale al pubblico', 5, 8),
  ('SPECIAL_HELMET', 'Casco speciale', 'Casco con scritta/grafica dedicata', 5, 9);

-- Codes now come from the catalog instead of a fixed list.
alter table public.jury_bonuses drop constraint jury_bonuses_code_check;
alter table public.jury_bonuses
  add constraint jury_bonuses_code_fkey
  foreign key (code) references public.jury_bonus_types (code) on update cascade;

-- Who proposed the bonus: the admin by hand, or the automatic photo check (phase 6).
alter table public.jury_bonuses
  add column source text not null default 'admin' check (source in ('admin', 'auto'));

alter table public.jury_bonus_types enable row level security;

create policy "Jury bonus types are readable by everyone"
  on public.jury_bonus_types for select to anon, authenticated using (true);
create policy "Admins manage jury bonus types"
  on public.jury_bonus_types for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.jury_bonus_types to anon, authenticated;
grant insert, update, delete on public.jury_bonus_types to authenticated;
grant all on public.jury_bonus_types to service_role;
