-- Saved general standings (L5, 23/11/2026): the same as computing them, refreshed only
-- by the import (secret key) or an admin.
reset role;
set local request.jwt.claims = '{"role": "service_role"}';
do $$
begin
  perform public.refresh_season_standings();
  if exists (
    (select * from public.season_standings() except select * from public.rank_teams(public.played_round_ids(public.current_season())))
    union all
    (select * from public.rank_teams(public.played_round_ids(public.current_season())) except select * from public.season_standings())
  ) then
    raise exception 'saved standings differ from the computed ones';
  end if;
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000d2", "role": "authenticated"}';
do $$
begin
  begin
    perform public.refresh_season_standings();
    raise exception 'a user could refresh the standings';
  exception when others then
    if sqlerrm <> 'not_allowed' then raise; end if;
  end;
  begin
    perform 1 from public.season_standings_snapshot;
    raise exception 'a user could read the saved standings table';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select 'ALL STANDINGS SNAPSHOT TESTS PASSED' as result;
