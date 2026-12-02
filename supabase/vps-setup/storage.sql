-- Buckets e policies de storage do self-host (reproduz a config da VPS)
-- BUCKETS
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('avatars','avatars','t',5242880,'{image/jpeg,image/jpg,image/png,image/webp}') on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('consultation-audio','consultation-audio','f',209715200,'{audio/*,video/webm,video/mp4,application/octet-stream}') on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('evidences','evidences','f',null,NULL) on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('round-audio','round-audio','f',31457280,NULL) on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('vault','vault','f',52428800,NULL) on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- POLICIES em storage.objects
create policy "Consultation owner deletes audio" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'consultation-audio'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
create policy "Consultation owner reads audio" on storage.objects as permissive for select to authenticated using (((bucket_id = 'consultation-audio'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM cases c
  WHERE (((c.id)::text = (storage.foldername(objects.name))[2]) AND (c.user_id = ( SELECT auth.uid() AS uid)))))));
create policy "Consultation owner uploads audio" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'consultation-audio'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND (EXISTS ( SELECT 1
   FROM cases c
  WHERE (((c.id)::text = (storage.foldername(objects.name))[2]) AND (c.user_id = ( SELECT auth.uid() AS uid)))))));
create policy "Owner deletes own round audio" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'round-audio'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Owner reads own round audio" on storage.objects as permissive for select to authenticated using (((bucket_id = 'round-audio'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Owner uploads own round audio" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'round-audio'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Users can delete own evidence files" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'evidences'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Users can delete their own avatar" on storage.objects as permissive for delete to public using (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Users can list their own avatar files" on storage.objects as permissive for select to authenticated using (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Users can update own evidence files" on storage.objects as permissive for update to authenticated using (((bucket_id = 'evidences'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Users can update their own avatar" on storage.objects as permissive for update to public using (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Users can upload own evidence files" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'evidences'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Users can upload their own avatar" on storage.objects as permissive for insert to public with check (((bucket_id = 'avatars'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Users can view own evidence files" on storage.objects as permissive for select to authenticated using (((bucket_id = 'evidences'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
create policy "Vault delete own" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'vault'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Vault read own" on storage.objects as permissive for select to authenticated using (((bucket_id = 'vault'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "Vault upload own" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'vault'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
