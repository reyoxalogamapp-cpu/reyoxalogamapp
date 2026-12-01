-- ===== 0006_aset_baca.sql =====
-- Menghapus file di Storage butuh izin SELECT juga (Storage memakai DELETE … RETURNING).
-- 0004 hanya memberi owner izin tulis/ubah/hapus di bucket `aset`, sehingga logo lama
-- tidak pernah terhapus saat logo diganti (penghapusan gagal diam-diam).
-- Bucket `aset` memang publik (logo tampil di nota), jadi izin baca ini tidak membuka data rahasia.
create policy aset_owner_baca on storage.objects for select to authenticated
  using (bucket_id = 'aset' and public.is_owner());
