-- ===== 0005_izin_tabel.sql =====
-- Sejak 2026-10-30 Supabase tidak lagi otomatis memberi izin tabel di schema public
-- kepada role Data API (anon, authenticated). 0003 ditulis dengan anggapan izin penuh
-- itu sudah ada, lalu mencabut sebagian. Tanpa migration ini, pengguna yang login pun
-- mendapat "permission denied" di semua tabel.
--
-- Di sini izin diberikan secara eksplisit, sama persis dengan hasil akhir yang dimaksud
-- 0003. Aman dijalankan di proyek lama (izin sudah ada) maupun proyek baru.
-- Izin hanya membuka tabel; baris tetap disaring RLS (is_staff() / is_owner()).
-- anon tetap tanpa izin tabel sama sekali.

-- Hanya baca. Perubahan hanya lewat simpan_nota, batal_nota, simpan_audit, set_saldo_awal.
grant select on public.nota, public.nota_item, public.audit, public.audit_item,
  public.mutasi_stok, public.penomoran to authenticated;

-- Barang: baca semua kolom. Tambah/ubah hanya kolom tertentu (sudah diberikan di 0003),
-- jadi stok_kg, nilai_stok, dan hpp tidak bisa diubah langsung.
grant select on public.barang to authenticated;

-- Customer: tambah & ubah, tidak boleh hapus (nonaktifkan saja).
grant select, insert, update on public.customer to authenticated;

-- Pengaturan: satu baris, hanya diubah (owner, dijaga RLS).
grant select, update on public.pengaturan to authenticated;

-- Pengguna & kas lain: dikelola owner (dijaga RLS).
grant select, insert, update, delete on public.pengguna to authenticated;
grant select, insert, update, delete on public.kas_lain to authenticated;

-- Foto stok: staff tambah & lihat, owner hapus (dijaga RLS). Tidak bisa diubah.
grant select, insert, delete on public.foto_stok to authenticated;

-- nomor_baru() menaikkan penomoran tanpa memeriksa peran. 0003 memberi izin eksekusi ke
-- semua fungsi, sehingga siapa pun yang login (termasuk email tak terdaftar) bisa
-- memanggilnya lewat API dan membuat nomor nota loncat. Fungsi ini cukup dipanggil
-- dari dalam simpan_nota (berjalan sebagai pemilik), jadi izin langsungnya dicabut.
revoke execute on function public.nomor_baru(text) from public, anon, authenticated;

-- Migration berikutnya:
-- - menambah tabel: beri GRANT secara eksplisit seperti di atas;
-- - menambah fungsi: beri izin per fungsi (grant execute on function public.nama(...) to
--   authenticated). Kalau memakai "grant execute on all functions" seperti 0003,
--   ulangi juga revoke nomor_baru di atas.
