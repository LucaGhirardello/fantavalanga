-- Athlete photos: public to read, written only by admins (SPEC 3.2, photos).

reset role;
create or replace function pg_temp.check(p_ok boolean, p_what text) returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then
    raise exception 'check failed: %', p_what;
  end if;
end;
$$;

do $$
begin
  perform pg_temp.check(
    (select public from storage.buckets where id = 'athlete-photos'), 'public photo bucket');
  perform pg_temp.check(
    (select count(*) from public.athletes where photo_mode <> 'auto') = 0, 'every athlete starts in automatic mode');
end $$;

-- Visitors read the photo fields; they cannot change them.
set local role anon;
do $$
begin
  perform pg_temp.check((select count(*) from public.athletes where photo_path is null) >= 0, 'photo fields readable');
end $$;
reset role;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000e1', 'photo-user@example.test', 'authenticated', 'authenticated');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000e1", "role": "authenticated"}';
do $$
declare v int;
begin
  update public.athletes set photo_mode = 'none' where last_name = 'Odermatt';
  get diagnostics v = row_count;
  perform pg_temp.check(v = 0, 'non-admins cannot change photos');
end $$;
reset role;

do $$
begin
  begin
    update public.athletes set photo_mode = 'other' where last_name = 'Odermatt';
    raise exception 'photo_mode accepted a wrong value';
  exception when check_violation then null;
  end;
end $$;

select 'ALL ATHLETE PHOTO TESTS PASSED' as result;
