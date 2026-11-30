-- ===== 0004_storage.sql =====
insert into storage.buckets (id, name, public) values
  ('aset', 'aset', true),            -- logo usaha
  ('foto-stok', 'foto-stok', false)  -- foto stok harian (privat, dibuka lewat signed URL)
on conflict (id) do nothing;

create policy aset_owner_tulis on storage.objects for insert to authenticated
  with check (bucket_id = 'aset' and public.is_owner());
create policy aset_owner_ubah on storage.objects for update to authenticated
  using (bucket_id = 'aset' and public.is_owner());
create policy aset_owner_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'aset' and public.is_owner());

create policy foto_staff_tulis on storage.objects for insert to authenticated
  with check (bucket_id = 'foto-stok' and public.is_staff());
create policy foto_staff_baca on storage.objects for select to authenticated
  using (bucket_id = 'foto-stok' and public.is_staff());
create policy foto_owner_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'foto-stok' and public.is_owner());
