-- Uji 0008: DP (uang muka) di nota dan tambah jenis logam oleh admin.
-- Total − DP = sisa. Sejak 0012 kas memakai DP yang dibayar dan sisa masuk neraca (lihat sisa_dp_0012).
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(20);

create schema uji;
grant usage on schema uji to authenticated, anon;
create function uji.masuk(p_email text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims',
    jsonb_build_object('email', p_email, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function uji.brg(p_nama text) returns bigint language sql stable as
  $$ select id from public.barang where nama = p_nama $$;
create table uji.hasil (kunci text primary key, nilai jsonb);
grant select, insert on uji.hasil to authenticated;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true),
  ('admin.uji@reyoxa.test', 'Admin Uji', 'admin', true);
update public.pengaturan set kas_awal = 50000000 where id = 1;
insert into public.customer (nama) values ('Pak Slamet'), ('Pabrik C'), ('Pak Darto');

select uji.masuk('owner.uji@reyoxa.test');
select public.set_saldo_awal(uji.brg('Tembaga'), 245.5, 120000);

-- ---------- Nota beli dengan DP ----------
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$
  insert into uji.hasil select 'nb', public.simpan_nota(jsonb_build_object(
    'jenis', 'beli', 'penjual_id', (select id from public.customer where nama = 'Pak Slamet'), 'dp', 500000,
    'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 12.5, 'potongan_kg', 0.5, 'harga', 122000))))
$$, 'Nota beli dengan DP 500.000 tersimpan');
select is((select dp from public.nota where nomor = 'NB-0001'), 500000::bigint, 'DP ke penjual tersimpan di nota');
select is((select total from public.nota where nomor = 'NB-0001'), 1464000::bigint, 'Total nota tetap 1.464.000 (DP tidak mengubah total)');
select is((select dp_beli from public.nota where nomor = 'NB-0001'), 0::bigint, 'dp_beli diabaikan untuk nota beli');
select is((select stok_kg from public.barang where nama = 'Tembaga'), 257.5::numeric, 'Stok tetap bertambah penuh (257,5 kg)');

select throws_ok($$
  select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', (select id from public.customer where nama = 'Pak Slamet'),
    'dp', 1464001, 'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 12, 'harga', 122000))))
$$, 'P0001', 'DP ke penjual tidak boleh lebih dari total nota', 'DP lebih dari total nota beli ditolak');
select throws_ok($$
  select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', (select id from public.customer where nama = 'Pak Slamet'),
    'dp', -1, 'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 1, 'harga', 1000))))
$$, 'P0001', 'DP tidak boleh minus', 'DP minus ditolak');
reset role; -- penomoran tidak bisa dibaca pengguna; cek sebagai superuser
select is((select terakhir from public.penomoran where jenis = 'beli'), 1, 'Nomor NB tidak terpakai oleh nota yang ditolak');
select uji.masuk('admin.uji@reyoxa.test');

-- ---------- Nota jual dengan DP ----------
select throws_ok($$
  select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', (select id from public.customer where nama = 'Pabrik C'),
    'dp', 7245001, 'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 57.5, 'harga', 126000))))
$$, 'P0001', 'DP dari pembeli tidak boleh lebih dari total nota', 'DP lebih dari total nota jual ditolak');
select lives_ok($$
  select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', (select id from public.customer where nama = 'Pabrik C'),
    'dp', 7245000, 'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 57.5, 'harga', 126000))))
$$, 'DP sama dengan total (lunas) boleh');
select is((select dp from public.nota where nomor = 'NJ-0001'), 7245000::bigint, 'DP dari pembeli tersimpan');

-- ---------- Transaksi langsung: DP dua sisi ----------
select lives_ok($$
  select public.simpan_nota(jsonb_build_object('jenis', 'langsung',
    'penjual_id', (select id from public.customer where nama = 'Pak Darto'), 'pembeli_id', (select id from public.customer where nama = 'Pabrik C'),
    'dp', 1000000, 'dp_beli', 2000000,
    'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 40, 'harga', 126000, 'harga_beli', 120000))))
$$, 'Transaksi langsung dengan DP dari pembeli & DP ke penjual tersimpan');
select is((select dp || '/' || dp_beli from public.nota where nomor = 'NL-0001'), '1000000/2000000', 'DP dari pembeli & DP ke penjual tersimpan terpisah');
select throws_ok($$
  select public.simpan_nota(jsonb_build_object('jenis', 'langsung',
    'penjual_id', (select id from public.customer where nama = 'Pak Darto'), 'pembeli_id', (select id from public.customer where nama = 'Pabrik C'),
    'dp_beli', 4800001,
    'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 40, 'harga', 126000, 'harga_beli', 120000))))
$$, 'P0001', 'DP ke penjual tidak boleh lebih dari total nota beli', 'DP ke penjual lebih dari total nota beli ditolak');

-- ---------- Kas memakai DP (sejak 0012; sebelumnya kas menghitung total penuh) ----------
-- NB-0001 DP 500.000 keluar · NJ-0001 DP = total 7.245.000 masuk · NL-0001 DP 1.000.000 masuk, DP 2.000.000 keluar.
-- Sisa (hutang 964.000 + 2.800.000, piutang 4.040.000) masuk neraca. Rincian di sisa_dp_0012.test.sql.
select uji.masuk('owner.uji@reyoxa.test');
select is((select (public.ringkasan_bulan((now() at time zone 'Asia/Jakarta')::date) ->> 'kas_akhir')::bigint),
  (50000000 - 500000 + 7245000 + 1000000 - 2000000)::bigint, 'Kas akhir memakai DP yang dibayar, bukan total penuh');
select is((select (public.ringkasan_bulan((now() at time zone 'Asia/Jakarta')::date) ->> 'seimbang')::boolean), true, 'Neraca tetap seimbang');

-- ---------- Tambah jenis logam ----------
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ insert into public.barang (nama, warna, urutan) values ('Tembaga Bakar', '#B4632F', 9) $$,
  'Admin boleh menambah jenis logam dari form nota');
select throws_ok($$ insert into public.barang (nama) values ('  tembaga bakar ') $$, '23505', null,
  'Nama logam kembar ditolak (besar/kecil huruf & spasi tepi diabaikan)');
select throws_ok($$ update public.barang set stok_kg = 5 where nama = 'Tembaga Bakar' $$, '42501', null,
  'Admin tetap tidak bisa mengubah stok langsung');
select uji.masuk('orang.asing@contoh.test');
select throws_ok($$ insert into public.barang (nama) values ('Timah') $$, '42501', null,
  'Email tak terdaftar tidak bisa menambah jenis logam');

select * from finish();
rollback;
