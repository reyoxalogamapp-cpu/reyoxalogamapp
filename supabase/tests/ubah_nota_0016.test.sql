-- Uji 0016: ubah nota (nomor tetap) selama belum ada aksi lain, isi lama tersimpan, stok/HPP sama
-- dengan bila nota langsung dibuat dengan isi baru, pembatalan nota yang sudah diubah.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(56);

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
create function uji.nota(p_nomor text) returns bigint language sql stable as
  $$ select id from public.nota where nomor = p_nomor $$;
create function uji.rb() returns jsonb language sql as
  $$ select public.ringkasan_bulan((now() at time zone 'Asia/Jakarta')::date) $$;
create function uji.item(p_logam text, p_kotor numeric, p_harga bigint, p_pot numeric default 0, p_hb bigint default null) returns jsonb
language sql stable as $$
  select jsonb_strip_nulls(jsonb_build_object('barang_id', uji.brg(p_logam), 'kotor_kg', p_kotor,
    'potongan_kg', p_pot, 'harga', p_harga, 'harga_beli', p_hb))
$$;
-- ubah_nota dengan jumlah_ubah terbaru (seperti aplikasi yang baru membuka notanya)
create function uji.ubah(p_nomor text, p jsonb) returns jsonb language sql as $$
  select public.ubah_nota(p || jsonb_build_object('nota_id', uji.nota(p_nomor),
    'jumlah_ubah', (select jumlah_ubah from public.nota where nomor = p_nomor)))
$$;
create function uji.cek(p_nomor text) returns text language sql as
  $$ select public.cek_ubah_nota(uji.nota(p_nomor)) $$;
create function uji.stok(p_logam text) returns text language sql stable as
  $$ select stok_kg || ' kg ' || nilai_stok || ' hpp ' || hpp from public.barang where nama = p_logam $$;
-- sisa baris buku stok terakhir = stok barang?
create function uji.buku_cocok(p_logam text) returns boolean language sql stable as $$
  select (m.sisa_kg, m.sisa_nilai) = (b.stok_kg, b.nilai_stok)
    from public.barang b
    join lateral (select * from public.mutasi_stok where barang_id = b.id order by id desc limit 1) m on true
   where b.nama = p_logam
$$;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true),
  ('admin.uji@reyoxa.test', 'Admin Uji', 'admin', true);
update public.pengaturan set kas_awal = 50000000,
  tanggal_mulai = date_trunc('month', (now() at time zone 'Asia/Jakarta'))::date where id = 1;
insert into public.customer (nama) values ('Pabrik C'), ('Koh Andi'), ('Pak Slamet'), ('Pak Darto');

select uji.masuk('owner.uji@reyoxa.test');
select public.set_saldo_awal(uji.brg('Tembaga'), 245.5, 120000);   -- 29.460.000
select public.set_saldo_awal(uji.brg('Kuningan'), 100, 80000);     -- 8.000.000

-- ================================================================ 1) Ubah nota beli
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'),
  'items', jsonb_build_array(uji.item('Tembaga', 12.5, 122000, 0.5)))) $$,
  '1 NB-0001: beli Tembaga 12,0 kg × 122.000 = 1.464.000');
select is(uji.stok('Tembaga'), '257.5 kg 30924000 hpp 120093.20', '2 Tembaga 257,5 kg setelah NB-0001');
select is(uji.cek('NB-0001'), null, '3 NB-0001 boleh diubah (belum ada aksi lain)');

select lives_ok($$ select uji.ubah('NB-0001', jsonb_build_object('penjual_id', uji.cust('Pak Slamet'),
  'pembayaran', 'transfer', 'catatan', 'revisi timbang',
  'items', jsonb_build_array(uji.item('Tembaga', 13.5, 122000, 0.5), uji.item('Kuningan', 10, 78000)))) $$,
  '4 Admin mengubah NB-0001: Tembaga 13,0 kg + Kuningan 10 kg');
select is((select nomor || ' ' || total || ' ' || total_berat || ' ' || pembayaran || ' ' || catatan
             from public.nota where id = uji.nota('NB-0001')),
          'NB-0001 2366000 23.0 transfer revisi timbang', '5 Nomor tetap; total, berat, pembayaran, catatan baru');
select is((select jumlah_ubah || ' ' || diubah_oleh || ' ' || (diubah_pada is not null) from public.nota where nomor = 'NB-0001'),
          '1 admin.uji@reyoxa.test true', '6 Tercatat diubah 1× oleh admin');
select is(uji.stok('Tembaga'), '258.5 kg 31046000 hpp 120100.58', '7 Tembaga = stok awal + 13,0 kg (sama seperti nota baru)');
select is(uji.stok('Kuningan'), '110.0 kg 8780000 hpp 79818.18', '8 Kuningan = stok awal + 10 kg');
select is((select count(*) from public.nota_item where nota_id = uji.nota('NB-0001')), 2::bigint, '9 Baris nota diganti isi baru');
select is((select string_agg(sumber || ':' || nilai || ':' || coalesce(keterangan, '-'), ' | ' order by id)
             from public.mutasi_stok where nota_id = uji.nota('NB-0001')),
          'nota_beli:1464000:- | ubah_nota:-1464000:Ubah NB-0001 (isi lama) | nota_beli:1586000:isi baru | nota_beli:780000:isi baru',
          '10 Buku stok: isi lama ditarik, isi baru dicatat (tidak ada baris yang dihapus)');
select ok(uji.buku_cocok('Tembaga') and uji.buku_cocok('Kuningan'), '11 Sisa buku stok terakhir = stok barang');
select is((select harga_beli from public.barang where nama = 'Kuningan'), 78000::bigint, '12 Harga beli terakhir Kuningan ikut isi baru');

select throws_ok($$ select public.ubah_nota(jsonb_build_object('nota_id', uji.nota('NB-0001'), 'jumlah_ubah', 0,
  'penjual_id', uji.cust('Pak Slamet'), 'items', jsonb_build_array(uji.item('Tembaga', 5, 122000)))) $$,
  'Nota ini baru saja diubah di perangkat lain. Buka lagi notanya lalu ulangi.', '13 Isi lama dari perangkat lain ditolak');
select throws_ok($$ select uji.ubah('NB-0001', jsonb_build_object('penjual_id', uji.cust('Pak Slamet'), 'items', '[]'::jsonb)) $$,
  'Nota belum berisi barang', '14 Ubah tanpa barang ditolak');
select throws_ok($$ select uji.ubah('NB-0001', jsonb_build_object('penjual_id', uji.cust('Pak Slamet'),
  'items', jsonb_build_array(uji.item('Tembaga', 5, 0)))) $$,
  'Baris 1: harga belum diisi', '15 Isian salah ditolak');
select is(uji.stok('Tembaga'), '258.5 kg 31046000 hpp 120100.58', '16 Ubah yang ditolak tidak mengubah stok');
select is((select jumlah_ubah from public.nota where nomor = 'NB-0001'), 1, '17 Ubah yang ditolak tidak tercatat');

-- ================================================================ 2) Ubah nota jual & aksi lain
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'),
  'items', jsonb_build_array(uji.item('Kuningan', 5, 85000)))) $$, '18 NJ-0001: jual Kuningan 5 kg');
select is(uji.cek('NB-0001'), 'Stok Kuningan sudah berubah lagi sesudah nota ini (nota lain atau audit).',
  '19 NB-0001 terkunci: Kuningan sudah dijual sesudahnya');
select throws_ok($$ select uji.ubah('NB-0001', jsonb_build_object('penjual_id', uji.cust('Pak Slamet'),
  'items', jsonb_build_array(uji.item('Tembaga', 13.5, 122000, 0.5)))) $$,
  'Stok Kuningan sudah berubah lagi sesudah nota ini (nota lain atau audit).', '20 Ubah NB-0001 ditolak');
select is(uji.stok('Kuningan'), '105.0 kg 8380909 hpp 79818.18', '21 Kuningan 105 kg setelah NJ-0001');

select lives_ok($$ select uji.ubah('NJ-0001', jsonb_build_object('pembeli_id', uji.cust('Pabrik C'),
  'items', jsonb_build_array(uji.item('Kuningan', 6, 85000), uji.item('Tembaga', 2, 126000)))) $$,
  '22 NJ-0001 diubah: Kuningan 6 kg + Tembaga 2 kg (Tembaga belum dipakai lagi sesudahnya)');
select is((select total || ' ' || untung from public.nota where nomor = 'NJ-0001'), '762000 42890',
  '23 Total & untung dihitung dari HPP sebelum nota');
select is(uji.stok('Kuningan'), '104.0 kg 8301091 hpp 79818.18', '24 Kuningan = 110 − 6 kg');
select is(uji.stok('Tembaga'), '256.5 kg 30805799 hpp 120100.58', '25 Tembaga = 258,5 − 2 kg');
select is(uji.cek('NB-0001'), 'Stok Kuningan, Tembaga sudah berubah lagi sesudah nota ini (nota lain atau audit).',
  '26 Alasan menyebut semua logam yang sudah berubah');
select throws_ok($$ select uji.ubah('NJ-0001', jsonb_build_object('pembeli_id', uji.cust('Pabrik C'),
  'items', jsonb_build_array(uji.item('Kuningan', 200, 85000)))) $$,
  'Stok Kuningan tidak cukup (sisa 110,0 kg)', '27 Stok dihitung tanpa nota itu sendiri; tetap tidak boleh minus');
select is(uji.stok('Kuningan'), '104.0 kg 8301091 hpp 79818.18', '28 Ubah yang ditolak tidak mengubah stok');
select ok(uji.buku_cocok('Tembaga') and uji.buku_cocok('Kuningan'), '29 Buku stok tetap cocok');

-- Logam lain yang sudah dipakai sesudah nota tidak boleh ditambahkan
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Darto'),
  'items', jsonb_build_array(uji.item('Aluminium', 20, 20000)))) $$, '30 NB-0002: beli Aluminium');
select throws_ok($$ select uji.ubah('NJ-0001', jsonb_build_object('pembeli_id', uji.cust('Pabrik C'),
  'items', jsonb_build_array(uji.item('Kuningan', 6, 85000), uji.item('Aluminium', 1, 25000)))) $$,
  'Stok Aluminium sudah berubah lagi sesudah nota ini (nota lain atau audit).', '31 Menambah logam yang sudah berubah sesudahnya ditolak');

-- Pelunasan = aksi lain
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'),
  'belum_lunas', true, 'dp', 0, 'items', jsonb_build_array(uji.item('Tembaga', 1, 126000)))) $$, '32 NJ-0002: jual belum lunas');
select is(uji.cek('NJ-0002'), null, '33 NJ-0002 boleh diubah sebelum ada pelunasan');
select lives_ok($$ select uji.ubah('NJ-0002', jsonb_build_object('pembeli_id', uji.cust('Koh Andi'),
  'belum_lunas', true, 'dp', 26000, 'items', jsonb_build_array(uji.item('Tembaga', 1, 126000)))) $$,
  '34 NJ-0002 diubah: dibayar 26.000 sekarang');
select is((select sisa from public.sisa_nota where nomor = 'NJ-0002' and pihak = 'pembeli'), 100000::bigint, '35 Sisa ikut isi baru');
select lives_ok($$ select public.simpan_pelunasan(jsonb_build_object('nota_id', uji.nota('NJ-0002'), 'pihak', 'pembeli',
  'jumlah', 50000, 'dari_saldo', false)) $$, '36 Pelunasan 50.000');
select is(uji.cek('NJ-0002'), 'Sudah ada pelunasan untuk nota ini.', '37 Setelah pelunasan nota terkunci');
select throws_ok($$ select uji.ubah('NJ-0002', jsonb_build_object('pembeli_id', uji.cust('Koh Andi'),
  'items', jsonb_build_array(uji.item('Tembaga', 1, 126000)))) $$,
  'Sudah ada pelunasan untuk nota ini.', '38 Ubah ditolak');

-- ================================================================ 3) Batal nota yang sudah diubah
select uji.masuk('owner.uji@reyoxa.test');
select lives_ok($$ select public.batal_nota(uji.nota('NJ-0001'), 'salah pembeli') $$, '39 Owner membatalkan NJ-0001 (sudah diubah)');
select is((select stok_kg || ' kg ' || nilai_stok from public.barang where nama = 'Kuningan'), '110.0 kg 8780000',
  '40 Stok Kuningan kembali penuh (isi baru dikembalikan)');
select is(uji.cek('NJ-0001'), 'Nota sudah dibatalkan.', '41 Nota batal tidak bisa diubah');
select throws_ok($$ select uji.ubah('NJ-0001', jsonb_build_object('pembeli_id', uji.cust('Pabrik C'),
  'items', jsonb_build_array(uji.item('Kuningan', 1, 85000)))) $$, 'Nota sudah dibatalkan.', '42 Ubah nota batal ditolak');

-- ================================================================ 4) Langsung & saldo customer
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'langsung', 'penjual_id', uji.cust('Pak Darto'),
  'pembeli_id', uji.cust('Pabrik C'), 'items', jsonb_build_array(uji.item('Besi', 10, 6000, 0, 5000)))) $$, '43 NL-0001: langsung Besi 10 kg');
select lives_ok($$ select public.simpan_saldo(jsonb_build_object('customer_id', uji.cust('Pabrik C'), 'pihak', 'pembeli',
  'jenis', 'setor', 'jumlah', 100000)) $$, '44 Pabrik C setor saldo 100.000');
select lives_ok($$ select uji.ubah('NL-0001', jsonb_build_object('penjual_id', uji.cust('Pak Darto'), 'pembeli_id', uji.cust('Pabrik C'),
  'potong_saldo', 100000, 'items', jsonb_build_array(uji.item('Besi', 20, 6500, 0, 5000)))) $$,
  '45 NL-0001 diubah: Besi 20 kg, potong seluruh saldo 100.000');
select is((select total || ' ' || total_beli || ' ' || untung || ' ' || potong_saldo from public.nota where nomor = 'NL-0001'),
  '130000 100000 30000 100000', '46 Total, untung, potongan saldo baru');
select is((select coalesce(sum(saldo), 0) from public.saldo_customer where customer_id = uji.cust('Pabrik C') and pihak = 'pembeli'),
  0::numeric, '47 Saldo Pabrik C habis terpakai');
select lives_ok($$ select uji.ubah('NL-0001', jsonb_build_object('penjual_id', uji.cust('Pak Darto'), 'pembeli_id', uji.cust('Pabrik C'),
  'potong_saldo', 100000, 'items', jsonb_build_array(uji.item('Besi', 20, 6500, 0, 5000)))) $$,
  '48 Diubah lagi dengan potongan yang sama: saldo nota itu sendiri tidak dihitung terpakai');
select throws_ok($$ select uji.ubah('NL-0001', jsonb_build_object('penjual_id', uji.cust('Pak Darto'), 'pembeli_id', uji.cust('Pabrik C'),
  'potong_saldo', 120000, 'items', jsonb_build_array(uji.item('Besi', 20, 6500, 0, 5000)))) $$,
  'Saldo pembeli tidak cukup', '49 Potongan lebih dari saldo ditolak');
select is((select jumlah_ubah from public.nota where nomor = 'NL-0001'), 2, '50 Dua kali diubah');

-- ================================================================ 5) Kas & neraca, hak akses
select uji.masuk('owner.uji@reyoxa.test');
select is((uji.rb() ->> 'pembelian') || ' ' || (uji.rb() ->> 'seimbang'), '2766000 true',
  '51 Ringkasan memakai isi baru (NB-0001 2.366.000 + NB-0002 400.000) dan tetap seimbang');
select is((select count(*) from public.nota_ubah), 5::bigint, '52 Owner bisa membaca semua isi lama (5 perubahan berhasil)');
select is((select sebelum -> 'items' -> 0 ->> 'barang' from public.nota_ubah where nota_id = uji.nota('NB-0001')), 'Tembaga',
  '53 Isi lama menyimpan nama logam');

select uji.masuk('admin.uji@reyoxa.test');
select is((select count(*) from public.nota_ubah), 0::bigint, '54 Admin tidak bisa membaca isi lama');
select throws_ok($$ select public.isi_nota(uji.nota('NB-0001'), '{}'::jsonb, null) $$, '42501', null,
  '55 isi_nota tidak bisa dipanggil langsung');

-- Nota bulan lalu
reset role;
update public.nota set tanggal = date_trunc('month', now()) - interval '2 days' where nomor = 'NB-0002';
select uji.masuk('admin.uji@reyoxa.test');
select is(uji.cek('NB-0002'), 'Hanya nota bulan ini yang bisa diubah.', '56 Nota bulan lalu tidak bisa diubah');

select * from finish();
rollback;
