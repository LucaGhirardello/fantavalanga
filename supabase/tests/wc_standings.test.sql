-- Official World Cup standings (23/11/2026): everyone reads them, nobody but the
-- import writes them.
reset role;
insert into public.wc_standings (season, gender, discipline, fis_competitor_id, rank, points, first_name, last_name, nation)
values ('2026/27', 'F', 'ALL', '269077', 1, 260, 'Lara', 'Colturi', 'ALB') on conflict (season, gender, discipline, fis_competitor_id) do nothing;

set local role anon;
do $$
begin
  if not exists (select 1 from public.wc_standings where season = '2026/27' and gender = 'F' and discipline = 'ALL' and fis_competitor_id = '269077') then raise exception 'anon cannot read the World Cup standings'; end if;
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d1", "role": "authenticated"}';
do $$
begin
  begin
    insert into public.wc_standings (season, gender, discipline, fis_competitor_id, rank, points, first_name, last_name, nation)
    values ('2026/27', 'M', 'ALL', '1', 1, 100, 'X', 'Y', 'ITA');
    raise exception 'a user could write the World Cup standings';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.wc_standings set points = 999;
    raise exception 'a user could change the World Cup standings';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
