-- SPEC 5b, F5: the season calendar as a .ics file that phones subscribe to.
-- The FIS import rewrites it (with the secret key) after every run; anyone can
-- read it by its public URL. No write policy: only the server writes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('calendar', 'calendar', true, 1048576, array['text/calendar'])
on conflict (id) do nothing;
