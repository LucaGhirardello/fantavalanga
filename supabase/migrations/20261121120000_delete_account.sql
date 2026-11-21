-- L3 (lancio di dicembre): "Elimina account" in the Profile, required by Apple and Google.
-- The signed-in user deletes their own account; everything that belongs to it goes with
-- it through the "on delete cascade" links: profile, teams (lineups, captains, points),
-- leagues created by the team (with their members) and memberships of other leagues,
-- notification devices, preferences and log. Team photo files are removed by the app
-- just before (the Storage API, not SQL).

-- Jury bonuses keep their points when the admin who assigned them is deleted.
alter table public.jury_bonuses drop constraint if exists jury_bonuses_created_by_fkey;
alter table public.jury_bonuses
  add constraint jury_bonuses_created_by_fkey foreign key (created_by) references auth.users (id) on delete set null;

create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  delete from auth.users where id = v_user;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
