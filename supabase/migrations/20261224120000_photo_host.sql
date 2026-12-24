-- Team and league photos only from this project's own storage (security review, 24/12/2026).
-- Before, the check accepted any host with the right path: an owner could point the photo
-- at their own server, which then saw the address of everyone looking at the standings and
-- skipped the bucket's size, type and report checks. Now the host must be this project's.
-- If an existing row had another host, VALIDATE fails and nothing of this file is applied.

do $$
declare
  c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where contype = 'c'
      and conrelid in ('public.teams'::regclass, 'public.leagues'::regclass)
      and pg_get_constraintdef(oid) like '%foto_url%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end
$$;

alter table public.teams
  add constraint teams_foto_url_check check (
    foto_url ~ '^https://atsmmdgetfklmmivgndk\.supabase\.co/storage/v1/object/public/foto-squadre/[0-9]+/[A-Za-z0-9._-]{1,80}$'
    and position('/foto-squadre/' || id || '/' in foto_url) > 0
  ) not valid;
alter table public.teams validate constraint teams_foto_url_check;

alter table public.leagues
  add constraint leagues_foto_url_check check (
    foto_url ~ '^https://atsmmdgetfklmmivgndk\.supabase\.co/storage/v1/object/public/foto-leghe/[0-9]+/[A-Za-z0-9._-]{1,80}$'
    and position('/foto-leghe/' || id || '/' in foto_url) > 0
  ) not valid;
alter table public.leagues validate constraint leagues_foto_url_check;
