-- Admins can add, replace and remove athlete photos from the admin panel (the
-- weekly import uses the secret key and does not need these). Kept in its own
-- migration: if the database refused policies on storage.objects, the photo
-- columns and the bucket (previous migration) would still be in place.

create policy "Admins read athlete photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'athlete-photos' and (select public.is_admin()));
create policy "Admins add athlete photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'athlete-photos' and (select public.is_admin()));
create policy "Admins update athlete photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'athlete-photos' and (select public.is_admin()))
  with check (bucket_id = 'athlete-photos' and (select public.is_admin()));
create policy "Admins delete athlete photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'athlete-photos' and (select public.is_admin()));
