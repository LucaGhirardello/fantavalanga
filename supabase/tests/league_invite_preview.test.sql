-- Invite preview (D4, 21/11/2026): name and number of teams, by code, also for visitors.
reset role;
insert into auth.users (id, email, aud, role)
values ('00000000-0000-4000-8000-0000000000b7', 'preview@example.test', 'authenticated', 'authenticated');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000b7", "role": "authenticated"}';
select public.create_team('Anteprima');
create temp table t_code on commit drop as select (public.create_league('Lega degli Amici')->>'invite_code') as code;
reset role;
grant select on t_code to anon;
set local role anon;
do $$
declare
  v jsonb;
  c text := (select code from t_code);
begin
  v := public.league_invite_preview(lower(c));
  if v->>'name' <> 'Lega degli Amici' or (v->>'members')::int <> 1 or (v->>'closed')::boolean then
    raise exception 'unexpected preview: %', v;
  end if;
  if public.league_invite_preview('NOPE00') is not null then raise exception 'unknown code gave a preview'; end if;
end $$;
reset role;

select 'ALL INVITE PREVIEW TESTS PASSED' as result;
