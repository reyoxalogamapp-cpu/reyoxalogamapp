-- ===== 0007_foto_stok.sql =====
-- Foto stok harian (SPEC 5.4, skenario 13).
--
-- 1) Tanggal dan pengunggah selalu diisi server (default kolom), tidak bisa diisi dari
--    aplikasi. Jadi foto tidak bisa "dimundurkan" ke tanggal lain atau diatasnamakan
--    orang lain. Aplikasi hanya mengirim path, logam (boleh kosong), dan keterangan.
revoke insert on public.foto_stok from authenticated;
grant insert (barang_id, path, keterangan) on public.foto_stok to authenticated;

-- 2) Bucket foto-stok hanya menerima JPEG dengan ukuran di bawah 400 KB.
--    Aplikasi sudah mengompres foto di HP (sisi terpanjang 1600 px, JPEG ±0,7),
--    batas ini menjaga kuota Storage gratis 1 GB bila ada unggahan di luar aplikasi.
update storage.buckets
set file_size_limit = 409600,
    allowed_mime_types = array['image/jpeg']
where id = 'foto-stok';
