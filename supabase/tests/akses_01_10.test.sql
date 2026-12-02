-- Uji hak akses (RLS & izin) — bagian SQL dari skenario SPEC 12 nomor 1 dan 10.
-- Bagian layar (layar "Akun belum terdaftar", menu owner tersembunyi) diuji di Fase 2.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
--
-- Semua langkah berjalan dalam satu transaksi lalu di-rollback.
begin;
select plan(43);

-- ---------- Alat bantu uji (ikut di-rollback) ----------
create schema uji;
grant usage on schema uji to authenticated, anon;

-- Meniru login Supabase: email ada di JWT, peran database = authenticated.
create function uji.masuk(p_email text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims',
    jsonb_build_object('email', p_email, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- Meniru pengunjung yang belum login (kunci anon tanpa sesi).
create function uji.tamu() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;

create function uji.brg(p_nama text) returns bigint language sql stable as
  $$ select id from public.barang where nama = p_nama $$;

create table uji.hasil (kunci text primary key, nilai jsonb);
grant select, insert on uji.hasil to authenticated;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test',  'Owner Uji',  'owner', true),
  ('admin.uji@reyoxa.test',  'Admin Uji',  'admin', true),
  ('mantan.uji@reyoxa.test', 'Mantan Uji', 'admin', false);
update public.pengaturan set kas_awal = 7000000 where id = 1;

-- ---------- Data contoh dari owner ----------
select uji.masuk('owner.uji@reyoxa.test');
select lives_ok($$ insert into public.customer (nama) values ('Pak Uji') $$, 'Owner menambah customer');
select lives_ok($$
  insert into uji.hasil select 'nb', public.simpan_nota(jsonb_build_object(
    'jenis', 'beli', 'penjual_id', (select id from public.customer where nama = 'Pak Uji'),
    'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 10, 'harga', 100000))))
$$, 'Owner menyimpan nota beli');
select lives_ok($$ insert into public.kas_lain (jenis, jumlah, keterangan) values ('tambah_modal', 1000000, 'Uji') $$,
  'Owner mencatat tambah modal');
select throws_ok($$ update public.barang set stok_kg = 999 where nama = 'Tembaga' $$, '42501', null,
  'Owner pun tidak bisa mengubah stok langsung (hanya lewat RPC)');
select throws_ok($$ delete from public.nota $$, '42501', null, 'Nota tidak bisa dihapus, oleh owner sekalipun');
select lives_ok($$ insert into public.barang (nama, warna, urutan) values ('Timah', '#7C8B99', 9) $$,
  'Owner boleh menambah jenis logam');

-- ---------- Skenario 1: email tidak terdaftar ----------
select uji.masuk('orang.asing@contoh.test');
select is((select count(*) from public.nota), 0::bigint, 'S1: nota tidak terlihat');
select is((select count(*) from public.mutasi_stok), 0::bigint, 'S1: buku stok tidak terlihat');
select is((select count(*) from public.barang), 0::bigint, 'S1: daftar logam tidak terlihat');
select is((select count(*) from public.customer), 0::bigint, 'S1: customer tidak terlihat');
select is((select count(*) from public.pengaturan), 0::bigint, 'S1: pengaturan tidak terlihat');
select is((select count(*) from public.pengguna), 0::bigint, 'S1: daftar pengguna tidak terlihat');
select throws_ok($$ select public.simpan_nota('{"jenis":"beli","penjual_id":1,"items":[{"barang_id":1,"kotor_kg":1,"harga":1}]}') $$,
  'P0001', 'Akun tidak terdaftar', 'S1: simpan_nota ditolak');
select throws_ok($$ select public.simpan_audit('{"items":[]}') $$, 'P0001', 'Akun tidak terdaftar', 'S1: simpan_audit ditolak');
select throws_ok($$ insert into public.customer (nama) values ('Penyusup') $$, '42501', null, 'S1: tidak bisa menambah customer');
select throws_ok($$ select public.nomor_baru('beli') $$, '42501', null,
  'S1: tidak bisa memakai nomor nota lewat nomor_baru()');

select uji.masuk('mantan.uji@reyoxa.test');
select is((select count(*) from public.nota), 0::bigint, 'S1: pengguna nonaktif juga tidak melihat nota');
select throws_ok($$ select public.simpan_nota('{"jenis":"beli","penjual_id":1,"items":[{"barang_id":1,"kotor_kg":1,"harga":1}]}') $$,
  'P0001', 'Akun tidak terdaftar', 'S1: pengguna nonaktif tidak bisa menyimpan nota');

-- ---------- Belum login (kunci anon) ----------
select uji.tamu();
select throws_ok($$ select count(*) from public.nota $$, '42501', null, 'Tamu: tabel nota tertutup');
select throws_ok($$ select public.simpan_nota('{}') $$, '42501', null, 'Tamu: tidak bisa memanggil simpan_nota');
select is(public.ping(), 'ok', 'Tamu: ping (untuk menjaga Supabase aktif) tetap bisa');

-- ---------- Skenario 10: admin ----------
select uji.masuk('admin.uji@reyoxa.test');
select is((select count(*) from public.nota), 1::bigint, 'S10: admin bisa melihat nota');
select is((select count(*) from public.kas_lain), 0::bigint, 'S10: admin tidak melihat kas lain (owner saja)');
select throws_ok($$ select public.batal_nota((select (nilai ->> 'id')::bigint from uji.hasil where kunci = 'nb'), 'Coba') $$,
  'P0001', 'Hanya owner yang bisa membatalkan nota', 'S10: admin tidak bisa membatalkan nota');
select throws_ok($$ select public.ringkasan_bulan(current_date) $$, 'P0001', 'Hanya owner',
  'S10: admin tidak bisa membuka laporan (ringkasan_bulan)');
select throws_ok($$ select public.set_saldo_awal(uji.brg('Tembaga'), 1, 1) $$, 'P0001',
  'Hanya owner yang bisa mengisi stok awal', 'S10: admin tidak bisa mengisi stok awal');
select throws_ok($$ update public.barang set stok_kg = 999 where nama = 'Tembaga' $$, '42501', null,
  'S10: admin tidak bisa mengubah stok_kg langsung');
select throws_ok($$ update public.barang set nilai_stok = 1, hpp = 1 where nama = 'Tembaga' $$, '42501', null,
  'S10: admin tidak bisa mengubah nilai stok / HPP langsung');
select throws_ok($$ insert into public.nota (nomor, jenis, penjual_id, dibuat_oleh) values ('NB-9999', 'beli', 1, 'x') $$,
  '42501', null, 'S10: admin tidak bisa menulis nota langsung');
select throws_ok($$ delete from public.mutasi_stok $$, '42501', null, 'S10: admin tidak bisa menghapus buku stok');
select throws_ok($$ update public.penomoran set terakhir = 0 $$, '42501', null, 'S10: admin tidak bisa mengubah penomoran');
select throws_ok($$ select public.nomor_baru('jual') $$, '42501', null,
  'S10: admin tidak bisa memanggil nomor_baru() langsung');
select throws_ok($$ insert into public.kas_lain (jenis, jumlah) values ('ambil_uang', 1) $$, '42501', null,
  'S10: admin tidak bisa mencatat kas lain');
-- Diubah 0008 (permintaan owner 2026-12-02): admin boleh MENAMBAH jenis logam dari form nota.
select lives_ok($$ insert into public.barang (nama) values ('Seng') $$,
  'S10: admin boleh menambah jenis logam (0008)');
select throws_ok($$ delete from public.customer $$, '42501', null, 'S10: customer tidak bisa dihapus');
select lives_ok($$ update public.barang set harga_beli = 123000, harga_jual = 126000 where nama = 'Tembaga' $$,
  'S10: admin boleh mengubah harga hari ini');
select is((select harga_beli from public.barang where nama = 'Tembaga'), 123000::bigint, 'S10: harga beli hari ini tersimpan');
select lives_ok($$ insert into public.customer (nama) values ('Bu Admin') $$, 'S10: admin boleh menambah customer');
select lives_ok($$ update public.pengaturan set kas_awal = 1 where id = 1 $$, 'S10: ubah pengaturan oleh admin tidak galat…');
select lives_ok($$ update public.pengguna set peran = 'owner' where email = 'admin.uji@reyoxa.test' $$,
  'S10: admin mencoba menjadikan dirinya owner…');

select uji.masuk('owner.uji@reyoxa.test');
select is((select kas_awal from public.pengaturan where id = 1), 7000000::bigint, '…tetapi kas awal tidak berubah');
select is((select peran from public.pengguna where email = 'admin.uji@reyoxa.test'), 'admin', '…tetapi perannya tetap admin');
select is((select nomor from public.nota where id = (select (nilai ->> 'id')::bigint from uji.hasil where kunci = 'nb')),
  'NB-0001', 'simpan_nota tetap bisa membuat nomor walau nomor_baru() tertutup');

select * from finish();
rollback;
