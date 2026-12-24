-- Blocking a player (App Store guideline 1.2, asked by Apple's review on 21/12/2026):
-- from a team card, a signed-in player blocks the player who owns that team. From then
-- on, for the one who blocked, that player's team shows with a neutral name and no photo
-- in every standings list and on its card, and the leagues that player created show the
-- same way in the Super Lega. Nobody else is affected and the blocked player is not told.
-- The block is undone from the same card («Sblocca»).

create table public.user_blocks (
  blocker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create index user_blocks_blocked on public.user_blocks (blocked);

comment on table public.user_blocks is 'Players blocked by a player. Written by block_team()/unblock_team(), read by my_blocks().';

alter table public.user_blocks enable row level security;

-- Players see and remove only their own blocks; adding goes through block_team(),
-- which knows the owner of a team without showing it.
grant select, delete on public.user_blocks to authenticated;

create policy user_blocks_own_select on public.user_blocks
  for select to authenticated
  using (blocker = (select auth.uid()));

create policy user_blocks_own_delete on public.user_blocks
  for delete to authenticated
  using (blocker = (select auth.uid()));

create function public.block_team(p_team_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_owner uuid;
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  select t.user_id into v_owner from public.teams t where t.id = p_team_id;
  if v_owner is null then
    raise exception 'team not found';
  end if;
  if v_owner = v_user then
    raise exception 'cannot block yourself';
  end if;
  if (select count(*) from public.user_blocks b where b.blocker = v_user) >= 500 then
    raise exception 'too many blocks';
  end if;
  insert into public.user_blocks (blocker, blocked) values (v_user, v_owner)
  on conflict do nothing;
end;
$$;

create function public.unblock_team(p_team_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  delete from public.user_blocks b
  where b.blocker = v_user
    and b.blocked = (select t.user_id from public.teams t where t.id = p_team_id);
end;
$$;

-- The teams and the leagues to hide for the player who asks: those of the players they
-- blocked (any season). Empty lists when not signed in.
create function public.my_blocks()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'teams', coalesce((
      select jsonb_agg(t.id order by t.id)
      from public.user_blocks b join public.teams t on t.user_id = b.blocked
      where b.blocker = (select auth.uid())
    ), '[]'::jsonb),
    'leagues', coalesce((
      select jsonb_agg(l.id order by l.id)
      from public.user_blocks b
      join public.teams t on t.user_id = b.blocked
      join public.leagues l on l.owner_team_id = t.id
      where b.blocker = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.block_team(bigint) from public, anon;
revoke all on function public.unblock_team(bigint) from public, anon;
revoke all on function public.my_blocks() from public, anon;
grant execute on function public.block_team(bigint) to authenticated;
grant execute on function public.unblock_team(bigint) to authenticated;
grant execute on function public.my_blocks() to authenticated;
