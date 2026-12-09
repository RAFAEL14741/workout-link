-- Exercise demo videos recorded/picked by the coach (Dec 9 2026).
-- Public bucket: the client link is slug-gated, file names are random uuids (unlisted, like YouTube "não listado").
-- Only the logged-in coach can write, and only inside her own folder: <coach uid>/<client id>/<uuid>.mp4 (+ .jpg poster).
-- 50 MB = Supabase free-plan hard cap per file; the app compresses to 720p H.264 in the browser first.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-videos', 'exercise-videos', true, 52428800,
        array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "coach reads own exercise videos" on storage.objects for select to authenticated
  using (bucket_id = 'exercise-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "coach uploads own exercise videos" on storage.objects for insert to authenticated
  with check (bucket_id = 'exercise-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "coach updates own exercise videos" on storage.objects for update to authenticated
  using (bucket_id = 'exercise-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "coach deletes own exercise videos" on storage.objects for delete to authenticated
  using (bucket_id = 'exercise-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
