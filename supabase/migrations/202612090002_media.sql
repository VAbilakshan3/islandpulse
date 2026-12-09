begin;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('studio-drafts','studio-drafts',false,8388608,array['image/png','image/jpeg','image/webp','application/pdf']),
       ('studio-public','studio-public',true,8388608,array['image/png','image/jpeg','image/webp','application/pdf'])
on conflict (id) do nothing;
create policy studio_media_read on storage.objects for select to authenticated using (
  bucket_id in ('studio-drafts','studio-public') and (select public.current_studio_role()) in ('admin','super_admin')
);
create policy studio_media_insert on storage.objects for insert to authenticated with check (
  bucket_id in ('studio-drafts','studio-public') and (select public.current_studio_role()) in ('admin','super_admin')
);
create policy studio_media_delete on storage.objects for delete to authenticated using (
  bucket_id in ('studio-drafts','studio-public') and (select public.current_studio_role()) in ('admin','super_admin')
);
commit;
