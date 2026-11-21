-- "Elimina account" (L3, 21/11/2026): the user and everything of theirs goes; others stay.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000d7', 'delete-1@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000d8', 'delete-2@example.test', 'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d7", "role": "authenticated"}';
select public.create_team('Da Cancellare');
select public.create_league('Lega da cancellare');
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d8", "role": "authenticated"}';
select public.create_team('Resto Qui');

-- Anonymous visitors cannot call it.
reset role;
set local role anon;
do $$
begin
  perform public.delete_my_account();
  raise exception 'anon could delete';
exception when insufficient_privilege then null;
end $$;

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d7", "role": "authenticated"}';
select public.delete_my_account();
reset role;

do $$
begin
  if exists (select 1 from auth.users where id = '00000000-0000-4000-8000-0000000000d7') then raise exception 'user not deleted'; end if;
  if exists (select 1 from public.teams where name = 'Da Cancellare') then raise exception 'team not deleted'; end if;
  if exists (select 1 from public.leagues where name = 'Lega da cancellare') then raise exception 'league not deleted'; end if;
  if not exists (select 1 from public.teams where name = 'Resto Qui') then raise exception 'other team deleted'; end if;
end $$;

select 'ALL DELETE ACCOUNT TESTS PASSED' as result;
