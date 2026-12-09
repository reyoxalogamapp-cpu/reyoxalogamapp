-- Uji 0012: DP masuk keuangan, sisa belum lunas (piutang/hutang), dan pelunasan per nota.
-- Kas hanya berubah sebesar uang yang dibayar (DP / pelunasan); sisa tampil di neraca; laba tetap.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(57);

-- ---------- Alat bantu uji (ikut di-rollback) ----------
create schema uji;
grant usage on schema uji to authenticated, anon;
create function uji.masuk(p_email text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims',
    jsonb_build_object('email', p_email, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function uji.anon() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;
create function uji.brg(p_nama text) returns bigint language sql stable as
  $$ select id from public.barang where nama = p_nama $$;
create function uji.cust(p_nama text) returns bigint language sql stable as
  $$ select id from public.customer where nama = p_nama $$;
-- Ringkasan bulan ini (0) atau bulan lalu (-1), dipanggil sebagai owner
create function uji.rb(p_geser int default 0) returns jsonb language sql as $$
  select public.ringkasan_bulan((((now() at time zone 'Asia/Jakarta')::date) + make_interval(months => p_geser))::date)
$$;
create function uji.lunasi(p_nomor text, p_pihak text, p_jumlah bigint, p_tanggal date default null) returns bigint
language sql as $$
  select public.simpan_pelunasan(jsonb_build_object(
    'nota_id', (select id from public.nota where nomor = p_nomor),
    'pihak', p_pihak, 'jumlah', p_jumlah, 'tanggal', p_tanggal, 'keterangan', 'uji'))
$$;
create function uji.hapus_pelunasan(p_nomor text default null) returns int language plpgsql as $$
declare v int;
begin
  delete from public.pelunasan
   where p_nomor is null or nota_id = (select id from public.nota where nomor = p_nomor);
  get diagnostics v = row_count;
  return v;
end $$;
create function uji.sisa(p_nomor text, p_pihak text) returns bigint language sql stable as
  $$ select sisa from public.sisa_nota where nomor = p_nomor and pihak = p_pihak $$;
create function uji.hari_ini() returns date language sql stable as
  $$ select (now() at time zone 'Asia/Jakarta')::date $$;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true),
  ('admin.uji@reyoxa.test', 'Admin Uji', 'admin', true);
update public.pengaturan set kas_awal = 50000000 where id = 1;
insert into public.customer (nama) values ('Pak Slamet'), ('Pabrik C'), ('Pak Darto');

select uji.masuk('owner.uji@reyoxa.test');
select public.set_saldo_awal(uji.brg('Tembaga'), 245.5, 120000);

-- ---------- Nota dengan & tanpa DP (admin) ----------
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'), 'dp', 500000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 12.5, 'potongan_kg', 0.5, 'harga', 122000))))
$$, '1 NB-0001: beli 1.464.000, DP ke penjual 500.000');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'), 'dp', 2000000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 57.5, 'harga', 126000))))
$$, '2 NJ-0001: jual 7.245.000, DP dari pembeli 2.000.000');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'langsung',
  'penjual_id', uji.cust('Pak Darto'), 'pembeli_id', uji.cust('Pabrik C'), 'dp', 1000000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 40, 'harga', 126000, 'harga_beli', 120000))))
$$, '3 NL-0001: tagih 5.040.000 (DP 1.000.000), bayar penjual 4.800.000 lunas');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'),
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 10, 'harga', 126000))))
$$, '4 NJ-0002: jual 1.260.000 tanpa DP (lunas)');

-- ---------- Kas hanya uang yang dibayar; sisa jadi piutang/hutang ----------
select uji.masuk('owner.uji@reyoxa.test');
select is((uji.rb() ->> 'uang_jual')::bigint, 3260000::bigint, '5 Uang masuk nota jual = DP 2.000.000 + lunas 1.260.000');
select is((uji.rb() ->> 'uang_beli')::bigint, 500000::bigint, '6 Uang keluar nota beli = DP 500.000');
select is((uji.rb() ->> 'uang_langsung')::bigint, -3800000::bigint, '7 Transaksi langsung: masuk DP 1.000.000 − keluar 4.800.000');
select is((uji.rb() ->> 'kas_akhir')::bigint, 48960000::bigint, '8 Kas akhir 50.000.000 + 3.260.000 − 500.000 − 3.800.000');
select is((uji.rb() ->> 'penjualan')::bigint, 8505000::bigint, '9 Penjualan (laporan) tetap total penuh');
select is((uji.rb() ->> 'piutang_akhir')::bigint, 9285000::bigint, '10 Piutang = sisa NJ-0001 5.245.000 + sisa NL-0001 4.040.000');
select is((uji.rb() ->> 'hutang_akhir')::bigint, 964000::bigint, '11 Hutang = sisa NB-0001 964.000');
select ok((uji.rb() ->> 'seimbang')::boolean, '12 Neraca seimbang dengan piutang & hutang');

-- ---------- Daftar sisa (view sisa_nota) ----------
select uji.masuk('admin.uji@reyoxa.test');
select is((select count(*) from public.sisa_nota), 3::bigint, '13 Admin melihat 3 sisi nota ber-DP (NJ-0002 & sisi penjual NL-0001 lunas, tidak ikut)');
select is(uji.sisa('NJ-0001', 'pembeli'), 5245000::bigint, '14 Sisa NJ-0001 dari pembeli 5.245.000');
select is(uji.sisa('NL-0001', 'pembeli'), 4040000::bigint, '15 Sisa NL-0001 dari pembeli 4.040.000');

-- ---------- Pelunasan (admin) ----------
select lives_ok($$ select uji.lunasi('NJ-0001', 'pembeli', 1000000) $$, '16 Admin mencatat pelunasan 1.000.000 dari pembeli');
select is((select dilunasi || '/' || sisa from public.sisa_nota where nomor = 'NJ-0001'), '1000000/4245000',
  '17 NJ-0001: sudah dilunasi 1.000.000, sisa 4.245.000');
select throws_ok($$ select uji.lunasi('NJ-0001', 'pembeli', 4245001) $$, 'P0001',
  'Jumlah pelunasan tidak boleh lebih dari sisa', '18 Pelunasan lebih dari sisa ditolak');
select throws_ok($$ select uji.lunasi('NJ-0001', 'penjual', 1000) $$, 'P0001',
  'Pihak pelunasan tidak cocok dengan jenis nota', '19 Nota jual tidak punya sisi penjual');
select throws_ok($$ select uji.lunasi('NJ-0002', 'pembeli', 1000) $$, 'P0001',
  'Nota ini sudah lunas', '20 Nota tanpa DP sudah lunas');
select throws_ok($$ select uji.lunasi('NL-0001', 'penjual', 1000) $$, 'P0001',
  'Nota ini sudah lunas', '21 Sisi penjual NL-0001 tanpa DP sudah lunas');
select throws_ok($$ select uji.lunasi('NJ-0001', 'pembeli', 0) $$, 'P0001',
  'Jumlah pelunasan harus lebih dari 0', '22 Jumlah 0 ditolak');
select throws_ok($$ select uji.lunasi('NJ-0001', 'pembeli', 1000, uji.hari_ini() + 1) $$, 'P0001',
  'Tanggal pelunasan tidak boleh lewat hari ini', '23 Tanggal besok ditolak');
select throws_ok($$ select uji.lunasi('NJ-0001', 'pembeli', 1000, uji.hari_ini() - 1) $$, 'P0001',
  'Tanggal pelunasan tidak boleh sebelum tanggal nota', '24 Tanggal sebelum nota ditolak');
select lives_ok($$ select uji.lunasi('NB-0001', 'penjual', 964000) $$, '25 Admin melunasi sisa ke penjual 964.000');
select throws_ok($$ select uji.lunasi('NB-0001', 'penjual', 1) $$, 'P0001',
  'Nota ini sudah lunas', '26 Nota yang sudah dilunasi menolak pelunasan lagi');
select is((select dibuat_oleh || '|' || tanggal || '|' || keterangan from public.pelunasan
            where nota_id = (select id from public.nota where nomor = 'NB-0001')),
  'admin.uji@reyoxa.test|' || uji.hari_ini() || '|uji', '27 Pelunasan mencatat pencatat, tanggal hari ini, keterangan');
select throws_ok($$ insert into public.pelunasan (nota_id, pihak, jumlah, dibuat_oleh)
  values ((select id from public.nota where nomor = 'NJ-0001'), 'pembeli', 5, 'x') $$, '42501', null,
  '28 Admin tidak bisa menambah pelunasan langsung (tanpa pemeriksaan sisa)');
select is(uji.hapus_pelunasan(), 0, '29 Admin tidak bisa menghapus pelunasan');

select uji.masuk('owner.uji@reyoxa.test');
select is((uji.rb() ->> 'pelunasan_masuk')::bigint, 1000000::bigint, '30 Pelunasan masuk dari pembeli 1.000.000');
select is((uji.rb() ->> 'pelunasan_keluar')::bigint, 964000::bigint, '31 Pelunasan keluar ke penjual 964.000');
select is((uji.rb() ->> 'kas_akhir')::bigint, 48996000::bigint, '32 Kas akhir 48.960.000 + 1.000.000 − 964.000');
select is((uji.rb() ->> 'piutang_akhir')::bigint, 8285000::bigint, '33 Piutang berkurang 1.000.000');
select is((uji.rb() ->> 'hutang_akhir')::bigint, 0::bigint, '34 Hutang lunas');
select ok((uji.rb() ->> 'seimbang')::boolean, '35 Neraca tetap seimbang setelah pelunasan');
select is(uji.hapus_pelunasan('NB-0001'), 1, '36 Owner bisa menghapus pelunasan yang salah');
select is((uji.rb() ->> 'kas_akhir') || '/' || (uji.rb() ->> 'hutang_akhir'), '49960000/964000',
  '37 Setelah dihapus: kas kembali, hutang muncul lagi');

-- ---------- Orang asing & belum login ----------
select uji.masuk('orang.asing@contoh.test');
select throws_ok($$ select public.simpan_pelunasan(jsonb_build_object('nota_id', 1, 'pihak', 'pembeli', 'jumlah', 1)) $$,
  'P0001', 'Akun tidak terdaftar', '38 Email tak terdaftar tidak bisa mencatat pelunasan');
select is((select count(*) from public.sisa_nota), 0::bigint, '39 Email tak terdaftar tidak melihat sisa apa pun');
select uji.anon();
select throws_ok($$ select count(*) from public.sisa_nota $$, '42501', null, '40 Belum login: daftar sisa tertutup');
select throws_ok($$ select public.simpan_pelunasan('{}'::jsonb) $$, '42501', null, '41 Belum login: tidak bisa mencatat pelunasan');
select throws_ok($$ select count(*) from public.pelunasan $$, '42501', null, '42 Belum login: tabel pelunasan tertutup');

-- ---------- Nota dibatalkan: DP & pelunasannya keluar dari kas ----------
select uji.masuk('owner.uji@reyoxa.test');
select lives_ok($$ select public.batal_nota((select id from public.nota where nomor = 'NJ-0001'), 'Salah pembeli') $$,
  '43 Owner membatalkan NJ-0001 (ada DP & pelunasan)');
select is((select count(*) from public.sisa_nota where nomor = 'NJ-0001'), 0::bigint, '44 Nota batal hilang dari daftar sisa');
select throws_ok($$ select uji.lunasi('NJ-0001', 'pembeli', 1000) $$, 'P0001', 'Nota sudah dibatalkan',
  '45 Nota batal menolak pelunasan');
select is((uji.rb() ->> 'kas_akhir')::bigint, 46960000::bigint, '46 Kas tanpa DP 2.000.000 & pelunasan 1.000.000 nota batal');
select is((uji.rb() ->> 'piutang_akhir')::bigint, 4040000::bigint, '47 Piutang tinggal NL-0001');
select ok((uji.rb() ->> 'seimbang')::boolean, '48 Neraca seimbang setelah nota ber-DP dibatalkan');

-- ---------- Pindah bulan: nota bulan lalu, pelunasan bulan ini ----------
reset role;
set local timezone to 'Asia/Jakarta'; -- "− 1 bulan" dihitung di jam Jakarta (aman juga di tanggal 1 dini hari)
update public.nota set tanggal = tanggal - interval '1 month';
update public.mutasi_stok set tanggal = tanggal - interval '1 month';
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select uji.lunasi('NB-0001', 'penjual', 400000) $$, '49 Pelunasan bulan ini untuk nota bulan lalu');

select uji.masuk('owner.uji@reyoxa.test');
select is((uji.rb(-1) ->> 'kas_akhir')::bigint, 46960000::bigint, '50 Bulan lalu: kas akhir 46.960.000');
select is((uji.rb(-1) ->> 'piutang_akhir') || '/' || (uji.rb(-1) ->> 'hutang_akhir'), '4040000/964000',
  '51 Bulan lalu: piutang 4.040.000, hutang 964.000');
select ok((uji.rb(-1) ->> 'seimbang')::boolean, '52 Bulan lalu: neraca seimbang');
select is((uji.rb() ->> 'kas_awal')::bigint, 46960000::bigint, '53 Bulan ini: kas awal = kas akhir bulan lalu');
select is((uji.rb() ->> 'pelunasan_keluar') || '/' || (uji.rb() ->> 'kas_akhir'), '400000/46560000',
  '54 Bulan ini: pelunasan ke penjual 400.000, kas akhir 46.560.000');
select is((uji.rb() ->> 'piutang_awal') || '/' || (uji.rb() ->> 'piutang_akhir') || '/' ||
          (uji.rb() ->> 'hutang_awal') || '/' || (uji.rb() ->> 'hutang_akhir'), '4040000/4040000/964000/564000',
  '55 Bulan ini: piutang & hutang awal/akhir');
select is((uji.rb() ->> 'modal_awal')::bigint,
  (uji.rb() ->> 'kas_awal')::bigint + (uji.rb() ->> 'nilai_stok_awal')::bigint + 4040000 - 964000,
  '56 Modal awal = kas awal + nilai stok awal + piutang awal − hutang awal');
select ok((uji.rb() ->> 'seimbang')::boolean, '57 Bulan ini: neraca seimbang');

select * from finish();
rollback;
