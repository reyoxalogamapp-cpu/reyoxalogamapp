-- ===== 0003_rls.sql =====
alter table public.pengaturan  enable row level security;
alter table public.pengguna    enable row level security;
alter table public.customer    enable row level security;
alter table public.barang      enable row level security;
alter table public.penomoran   enable row level security;
alter table public.nota        enable row level security;
alter table public.nota_item   enable row level security;
alter table public.audit       enable row level security;
alter table public.audit_item  enable row level security;
alter table public.mutasi_stok enable row level security;
alter table public.kas_lain    enable row level security;
alter table public.foto_stok   enable row level security;

-- Tidak ada akses untuk anon sama sekali
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- Tabel yang HANYA diubah lewat fungsi (simpan_nota, batal_nota, simpan_audit, set_saldo_awal)
revoke insert, update, delete on public.nota, public.nota_item, public.audit, public.audit_item,
       public.mutasi_stok, public.penomoran from authenticated;
create policy staff_baca on public.nota        for select to authenticated using (public.is_staff());
create policy staff_baca on public.nota_item   for select to authenticated using (public.is_staff());
create policy staff_baca on public.audit       for select to authenticated using (public.is_staff());
create policy staff_baca on public.audit_item  for select to authenticated using (public.is_staff());
create policy staff_baca on public.mutasi_stok for select to authenticated using (public.is_staff());

-- Barang: stok/nilai/HPP tidak bisa diubah langsung (izin per kolom)
revoke insert, update, delete on public.barang from authenticated;
grant insert (nama, warna, urutan, harga_beli, harga_jual) on public.barang to authenticated;
grant update (nama, warna, urutan, harga_beli, harga_jual, aktif) on public.barang to authenticated;
create policy staff_baca  on public.barang for select to authenticated using (public.is_staff());
create policy owner_tambah on public.barang for insert to authenticated with check (public.is_owner());
create policy staff_ubah  on public.barang for update to authenticated
  using (public.is_staff()) with check (public.is_staff());   -- admin boleh ubah harga hari ini

-- Customer: semua staff boleh tambah & ubah, tidak boleh hapus (nonaktifkan saja)
revoke delete on public.customer from authenticated;
create policy staff_baca   on public.customer for select to authenticated using (public.is_staff());
create policy staff_tambah on public.customer for insert to authenticated with check (public.is_staff());
create policy staff_ubah   on public.customer for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Pengaturan & pengguna: baca semua staff, ubah owner
revoke insert, delete on public.pengaturan from authenticated;
create policy staff_baca on public.pengaturan for select to authenticated using (public.is_staff());
create policy owner_ubah on public.pengaturan for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy staff_baca  on public.pengguna for select to authenticated using (public.is_staff());
create policy owner_kelola on public.pengguna for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- Kas lain (tambah modal / ambil uang): owner saja
create policy owner_semua on public.kas_lain for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- Foto stok: staff tambah & lihat, owner hapus
revoke update on public.foto_stok from authenticated;
create policy staff_baca   on public.foto_stok for select to authenticated using (public.is_staff());
create policy staff_tambah on public.foto_stok for insert to authenticated with check (public.is_staff());
create policy owner_hapus  on public.foto_stok for delete to authenticated using (public.is_owner());

-- Eksekusi fungsi: cabut dari PUBLIC & anon, beri ke authenticated
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.ping() to anon;
-- Ulangi tiga baris di atas di setiap migration yang menambah fungsi baru.
