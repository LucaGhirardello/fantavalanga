-- Feedback from the players (Luca, 17/12/2026): Profilo → «Lasciaci un feedback».
--   * a signed-in player writes a message (3–2000 characters); it is saved with the app's
--     language and platform, and deleted with the account (on delete cascade);
--   * players never read feedback, not even their own: they only send it, through
--     send_feedback(), at most 10 a day each (no spam);
--   * the admin reads it (and the team's name) in the admin panel through admin_feedback().

create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  message text not null check (char_length(message) between 3 and 2000),
  language text check (language in ('it', 'de', 'lld')),
  platform text check (char_length(platform) <= 20),
  created_at timestamptz not null default now()
);

create index feedback_user_created on public.feedback (user_id, created_at);

comment on table public.feedback is 'Messages from players (Profilo → feedback). Written only by send_feedback(), read by the admin.';

alter table public.feedback enable row level security;

-- Only the admin, straight on the table (e.g. to delete a message); players go through send_feedback().
grant select, delete on public.feedback to authenticated;

create policy feedback_admin_select on public.feedback
  for select to authenticated
  using ((select public.is_admin()));

create policy feedback_admin_delete on public.feedback
  for delete to authenticated
  using ((select public.is_admin()));

create function public.send_feedback(p_message text, p_language text default null, p_platform text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_message text := trim(coalesce(p_message, ''));
begin
  if v_user is null then
    raise exception 'not signed in';
  end if;
  if char_length(v_message) < 3 then
    raise exception 'feedback too short';
  end if;
  if char_length(v_message) > 2000 then
    raise exception 'feedback too long';
  end if;
  if (select count(*) from public.feedback f where f.user_id = v_user and f.created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many feedback messages';
  end if;
  insert into public.feedback (user_id, message, language, platform)
  values (
    v_user,
    v_message,
    case when p_language in ('it', 'de', 'lld') then p_language end,
    left(p_platform, 20)
  );
end;
$$;

revoke execute on function public.send_feedback(text, text, text) from public, anon;
grant execute on function public.send_feedback(text, text, text) to authenticated;

-- Admin only: the latest 200 messages, newest first, with the team's name when there is one.
create function public.admin_feedback()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  return coalesce((
    select jsonb_agg(row_to_json(x) order by x.created_at desc)
    from (
      select f.id, f.message, f.language, f.platform, f.created_at,
        (select t.name from public.teams t where t.user_id = f.user_id order by t.created_at desc limit 1) as team_name
      from public.feedback f
      order by f.created_at desc
      limit 200
    ) x
  ), '[]'::jsonb);
end;
$$;

revoke execute on function public.admin_feedback() from public, anon;
grant execute on function public.admin_feedback() to authenticated;
