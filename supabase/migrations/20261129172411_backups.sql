-- Automatic weekly backups: private bucket, files at <userId>/hedonist-<date>.json.
-- Written by the server (secret key) only; each user may read their own folder.
insert into storage.buckets (id, name, public)
values ('backups', 'backups', false)
on conflict (id) do nothing;

create policy backups_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.is_approved()));
