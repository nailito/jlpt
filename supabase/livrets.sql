-- Espace privé des livrets officiels. À coller une fois dans Supabase : SQL Editor > New query > Run.
-- Le script peut être relancé sans rien effacer.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('livrets', 'livrets', false, 31457280, array['application/octet-stream'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Chaque compte ne lit et n'écrit que dans son dossier, et seulement les six livrets.
drop policy if exists "ses livrets seulement" on storage.objects;
create policy "ses livrets seulement" on storage.objects for all to authenticated
  using (bucket_id = 'livrets' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'livrets' and name ~ ('^' || (select auth.uid())::text || '/20(12|18)-n[345]\.livret$'));
