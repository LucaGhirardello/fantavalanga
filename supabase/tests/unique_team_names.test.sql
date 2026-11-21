-- Unique team names (21/11/2026): capitals and spaces do not count; a taken name
-- gives "name_taken" and free suggestions.
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-4000-8000-0000000000c7', 'names-1@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000c8', 'names-2@example.test', 'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000c7", "role": "authenticated"}';
do $$
declare c jsonb;
begin
  -- Free name: not taken, no suggestions.
  c := public.team_name_check('Valanga Prova');
  if (c->>'taken')::boolean then raise exception 'free name reported taken: %', c; end if;
  perform public.create_team('Valanga   Prova');
  if (select name from public.teams where user_id = '00000000-0000-4000-8000-0000000000c7') <> 'Valanga Prova' then
    raise exception 'spaces inside the name not tidied';
  end if;
  -- One's own name counts as free.
  c := public.team_name_check('valanga prova');
  if (c->>'taken')::boolean then raise exception 'own name reported taken'; end if;
end $$;

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000c8", "role": "authenticated"}';
do $$
declare c jsonb;
begin
  c := public.team_name_check(' valangaPROVA ');
  if not (c->>'taken')::boolean then raise exception 'same name with other capitals/spaces not taken: %', c; end if;
  if c->'suggestions' <> '["valangaPROVA 2", "valangaPROVA 3", "valangaPROVA 4"]'::jsonb then
    raise exception 'unexpected suggestions: %', c;
  end if;
  begin
    perform public.create_team('VALANGA prova');
    raise exception 'duplicate name accepted';
  exception when others then
    if sqlerrm <> 'name_taken' then raise exception 'expected name_taken, got %', sqlerrm; end if;
  end;
  -- A suggestion is really free.
  perform public.create_team(c->'suggestions'->>0);
end $$;

-- Renaming one's team onto a taken name is refused by the unique index.
do $$
begin
  update public.teams set name = 'Valanga  PROVA' where user_id = '00000000-0000-4000-8000-0000000000c8';
  raise exception 'rename onto a taken name accepted';
exception when unique_violation then null;
end $$;
reset role;

select 'ALL UNIQUE TEAM NAME TESTS PASSED' as result;
