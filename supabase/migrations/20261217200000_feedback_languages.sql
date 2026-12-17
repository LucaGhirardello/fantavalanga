-- Feedback in the new languages of the app (17/12/2026): French, Slovenian and English too.
alter table public.feedback drop constraint if exists feedback_language_check;
alter table public.feedback add constraint feedback_language_check
  check (language in ('it', 'de', 'fr', 'sl', 'en', 'lld'));

create or replace function public.send_feedback(p_message text, p_language text default null, p_platform text default null)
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
    case when p_language in ('it', 'de', 'fr', 'sl', 'en', 'lld') then p_language end,
    left(p_platform, 20)
  );
end;
$$;
