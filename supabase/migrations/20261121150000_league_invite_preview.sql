-- D4 (lancio di dicembre): the preview of an invite link on WhatsApp shows the league's
-- name and how many teams it has. Whoever has the invite code can see them anyway by
-- opening the link; nothing else of the league is shown (no team names, no owner).
create function public.league_invite_preview(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', l.name,
    'members', (select count(*) from public.league_members m where m.league_id = l.id),
    'closed', l.closed
  )
  from public.leagues l
  where l.invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

revoke all on function public.league_invite_preview(text) from public;
grant execute on function public.league_invite_preview(text) to anon, authenticated;
