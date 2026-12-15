-- Uji 0015: nota "Belum lunas" (boleh tanpa uang sama sekali) dan hutang/piutang uang tanpa nota,
-- termasuk pembayarannya, hapus oleh owner, kas & neraca.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(62);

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
create function uji.hari_ini() returns date language sql stable as
  $$ select (now() at time zone 'Asia/Jakarta')::date $$;
create function uji.sisa(p_nomor text, p_pihak text) returns bigint language sql stable as
  $$ select sisa from public.sisa_nota where nomor = p_nomor and pihak = p_pihak $$;
create function uji.hp(p_cust text, p_arah text, p_jumlah bigint, p_kas boolean default true, p_tanggal date default null) returns bigint
language sql as $$
  select public.simpan_hutang_piutang(jsonb_build_object('customer_id', uji.cust(p_cust), 'arah', p_arah,
    'jumlah', p_jumlah, 'lewat_kas', p_kas, 'tanggal', p_tanggal, 'keterangan', 'uji'))
$$;
create function uji.id_hp(p_cust text) returns bigint language sql stable as
  $$ select max(id) from public.hutang_piutang where customer_id = uji.cust(p_cust) $$;
create function uji.sisa_hp(p_cust text) returns bigint language sql stable as
  $$ select sisa from public.sisa_hutang_piutang where id = uji.id_hp(p_cust) $$;
create function uji.bayar(p_cust text, p_jumlah bigint, p_tanggal date default null) returns bigint
language sql as $$
  select public.bayar_hutang_piutang(jsonb_build_object('hutang_piutang_id', uji.id_hp(p_cust),
    'jumlah', p_jumlah, 'tanggal', p_tanggal))
$$;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true),
  ('admin.uji@reyoxa.test', 'Admin Uji', 'admin', true);
update public.pengaturan set kas_awal = 50000000,
  tanggal_mulai = date_trunc('month', (now() at time zone 'Asia/Jakarta'))::date where id = 1;
insert into public.customer (nama) values ('Pabrik C'), ('Koh Andi'), ('Pak Slamet'), ('Pak Darto');

select uji.masuk('owner.uji@reyoxa.test');
select public.set_saldo_awal(uji.brg('Tembaga'), 245.5, 120000);

-- ================================================================ 1) Nota belum lunas
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'),
  'belum_lunas', true, 'dp', 0,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 57.5, 'harga', 126000))))
$$, '1 NJ-0001: jual 7.245.000 belum lunas tanpa uang sama sekali');
select is(uji.sisa('NJ-0001', 'pembeli'), 7245000::bigint, '2 Sisa NJ-0001 = seluruh total');
select is((select belum_lunas from public.nota where nomor = 'NJ-0001'), true, '3 Tanda belum lunas tersimpan');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'),
  'belum_lunas', true, 'dp', 500000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 12.5, 'potongan_kg', 0.5, 'harga', 122000))))
$$, '4 NB-0001: beli 1.464.000 belum lunas, dibayar 500.000 sekarang');
select is(uji.sisa('NB-0001', 'penjual'), 964000::bigint, '5 Sisa ke penjual 964.000');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'),
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 10, 'harga', 126000))))
$$, '6 NJ-0002: jual 1.260.000 lunas (tanpa tanda, DP kosong)');
select is((select count(*) from public.sisa_nota where nomor = 'NJ-0002'), 0::bigint, '7 Nota lunas tidak punya sisa');
select throws_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'),
  'belum_lunas', true, 'dp', 630000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 5, 'harga', 126000))))
$$, 'P0001', 'Belum lunas: uang yang dibayar sekarang harus kurang dari total. Pilih Lunas bila dibayar penuh.',
  '8 Belum lunas tapi dibayar penuh ditolak');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'langsung',
  'penjual_id', uji.cust('Pak Slamet'), 'pembeli_id', uji.cust('Pabrik C'), 'belum_lunas_beli', true, 'dp_beli', 0,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 8, 'harga', 130000, 'harga_beli', 120000))))
$$, '9 NL-0001: langsung, pembeli lunas 1.040.000, ke penjual 960.000 belum dibayar');
select is(uji.sisa('NL-0001', 'penjual'), 960000::bigint, '10 Sisa langsung ke penjual = total beli');
select is((select count(*) from public.sisa_nota where nomor = 'NL-0001' and pihak = 'pembeli'), 0::bigint,
  '11 Sisi pembeli langsung tetap lunas');
select throws_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'langsung',
  'penjual_id', uji.cust('Pak Slamet'), 'pembeli_id', uji.cust('Pabrik C'), 'belum_lunas_beli', true, 'dp_beli', 960000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 8, 'harga', 130000, 'harga_beli', 120000))))
$$, 'P0001', 'Belum lunas: uang ke penjual sekarang harus kurang dari total nota beli. Pilih Lunas bila dibayar penuh.',
  '12 Langsung: belum lunas ke penjual tapi dibayar penuh ditolak');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'),
  'belum_lunas_beli', true,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 5, 'harga', 126000))))
$$, '13 NJ-0003: jual 630.000; tanda sisi beli diabaikan untuk nota jual');
select is((select belum_lunas_beli from public.nota where nomor = 'NJ-0003'), false, '14 belum_lunas_beli hanya untuk langsung');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'), 'dp', 100000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 2, 'harga', 126000))))
$$, '15 NJ-0004: aplikasi lama (DP tanpa tanda) tetap tercatat belum lunas');
select is(uji.sisa('NJ-0004', 'pembeli'), 152000::bigint, '16 Sisa NJ-0004 = 252.000 − DP 100.000');
select throws_ok($$ update public.nota set belum_lunas = true where nomor = 'NJ-0002' $$, '42501', null,
  '17 Admin tidak bisa mengubah tanda belum lunas langsung');
select lives_ok($$ select public.simpan_pelunasan(jsonb_build_object('nota_id', uji.nota('NJ-0001'), 'pihak', 'pembeli', 'jumlah', 2000000)) $$,
  '18 Pelunasan NJ-0001 2.000.000');
select is(uji.sisa('NJ-0001', 'pembeli'), 5245000::bigint, '19 Sisa NJ-0001 tinggal 5.245.000');
select throws_ok($$ select public.simpan_pelunasan(jsonb_build_object('nota_id', uji.nota('NJ-0001'), 'pihak', 'pembeli', 'jumlah', 5245001)) $$,
  'P0001', 'Jumlah pelunasan tidak boleh lebih dari sisa', '20 Pelunasan lebih dari sisa ditolak');
select lives_ok($$ select public.simpan_pelunasan(jsonb_build_object('nota_id', uji.nota('NB-0001'), 'pihak', 'penjual', 'jumlah', 964000)) $$,
  '21 NB-0001 dilunasi 964.000');
select is(uji.sisa('NB-0001', 'penjual'), 0::bigint, '22 NB-0001 lunas');

select uji.masuk('owner.uji@reyoxa.test');
-- Kas: 50.000.000 − 500.000 (NB-0001) + 1.260.000 (NJ-0002) + 1.040.000 (NL-0001 pembeli) + 630.000 (NJ-0003)
--      + 100.000 (DP NJ-0004) + 2.000.000 (pelunasan NJ-0001) − 964.000 (pelunasan NB-0001) = 53.566.000
select is((uji.rb() ->> 'kas_akhir')::bigint, 53566000::bigint, '23 Kas hanya menghitung uang yang benar-benar dibayar');
select is((uji.rb() ->> 'uang_jual')::bigint, 1990000::bigint, '24 Uang dari nota jual: 0 + 1.260.000 + 630.000 + 100.000');
select is((uji.rb() ->> 'piutang_akhir')::bigint, 5397000::bigint, '25 Piutang nota 5.245.000 + 152.000');
select is((uji.rb() ->> 'hutang_akhir')::bigint, 960000::bigint, '26 Hutang nota = sisa NL-0001 ke penjual');
select ok((uji.rb() ->> 'seimbang')::boolean, '27 Neraca seimbang dengan nota belum lunas');

-- ================================================================ 2) Hutang / piutang tanpa nota
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select uji.hp('Pak Darto', 'piutang', 2000000) $$, '28 Admin: Pak Darto pinjam 2.000.000 (kas keluar)');
select is(uji.sisa_hp('Pak Darto'), 2000000::bigint, '29 Sisa piutang Pak Darto 2.000.000');
select throws_ok($$ select uji.hp('Pabrik C', 'hutang', 3000000, false) $$, 'P0001',
  'Hutang lama hanya bisa dicatat owner', '30 Admin tidak bisa mencatat hutang lama');
select throws_ok($$ select uji.hp('Pabrik C', 'hutang', 1000, true, (select tanggal_mulai - 1 from public.pengaturan where id = 1)) $$,
  'P0001', 'Tanggal sebelum mulai pembukuan: catat sebagai hutang lama', '31 Lewat kas sebelum mulai pembukuan ditolak');
select throws_ok($$ select uji.hp('Pabrik C', 'hutang', 1000, true, uji.hari_ini() + 1) $$, 'P0001',
  'Tanggal tidak boleh lewat hari ini', '32 Tanggal besok ditolak');
select throws_ok($$ select uji.hp('Pabrik C', 'hutang', 0) $$, 'P0001', 'Jumlah harus lebih dari 0', '33 Jumlah 0 ditolak');
select throws_ok($$ select uji.hp('Pabrik C', 'pinjam', 1000) $$, 'P0001', 'Jenis hutang/piutang tidak dikenal', '34 Arah salah ditolak');
select throws_ok($$ select public.simpan_hutang_piutang(jsonb_build_object('customer_id', -1, 'arah', 'hutang', 'jumlah', 5)) $$,
  'P0001', 'Customer tidak ditemukan', '35 Customer tidak ada ditolak');
select throws_ok($$ insert into public.hutang_piutang (customer_id, arah, tanggal, jumlah, dibuat_oleh)
  values (uji.cust('Pabrik C'), 'hutang', uji.hari_ini(), 5, 'x') $$, '42501', null,
  '36 Admin tidak bisa menulis langsung ke tabel hutang_piutang');
select throws_ok($$ insert into public.bayar_hutang_piutang (hutang_piutang_id, jumlah, dibuat_oleh)
  values (uji.id_hp('Pak Darto'), 5, 'x') $$, '42501', null, '37 Admin tidak bisa menulis langsung ke tabel pembayaran');

select uji.masuk('owner.uji@reyoxa.test');
select lives_ok($$ select uji.hp('Pabrik C', 'hutang', 3000000, false, (select tanggal_mulai - 10 from public.pengaturan where id = 1)) $$,
  '38 Owner: hutang lama ke Pabrik C 3.000.000 (sebelum pakai aplikasi, kas tetap)');

select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select uji.bayar('Pak Darto', 500000) $$, '39 Pak Darto mencicil 500.000 (kas masuk)');
select is(uji.sisa_hp('Pak Darto'), 1500000::bigint, '40 Sisa piutang Pak Darto 1.500.000');
select throws_ok($$ select uji.bayar('Pak Darto', 1500001) $$, 'P0001', 'Jumlah pembayaran tidak boleh lebih dari sisa',
  '41 Bayar lebih dari sisa ditolak');
select throws_ok($$ select uji.bayar('Pak Darto', 1000, uji.hari_ini() - 1) $$, 'P0001',
  'Tanggal pembayaran tidak boleh sebelum tanggal catatan', '42 Bayar sebelum tanggal catatan ditolak');
select throws_ok($$ select uji.bayar('Pak Darto', 1000, uji.hari_ini() + 1) $$, 'P0001',
  'Tanggal pembayaran tidak boleh lewat hari ini', '43 Bayar tanggal besok ditolak');
select lives_ok($$ select uji.bayar('Pabrik C', 1000000) $$, '44 Bayar hutang lama ke Pabrik C 1.000.000 (kas keluar)');
select lives_ok($$ select uji.hp('Koh Andi', 'hutang', 4000000) $$, '45 Admin: pinjam 4.000.000 dari Koh Andi (kas masuk)');

select uji.masuk('owner.uji@reyoxa.test');
-- Kas: 53.566.000 − 2.000.000 + 500.000 − 1.000.000 + 4.000.000 = 55.066.000
select is((uji.rb() ->> 'kas_akhir')::bigint, 55066000::bigint, '46 Kas ikut pinjaman & pembayaran (hutang lama tidak)');
select is((uji.rb() ->> 'piutang_lain_keluar')::bigint, 2000000::bigint, '47 Uang dipinjamkan bulan ini 2.000.000');
select is((uji.rb() ->> 'hutang_lain_masuk')::bigint, 4000000::bigint, '48 Uang dipinjam bulan ini 4.000.000');
select is((uji.rb() ->> 'bayar_piutang_lain')::bigint, 500000::bigint, '49 Pembayaran piutang masuk 500.000');
select is((uji.rb() ->> 'bayar_hutang_lain')::bigint, 1000000::bigint, '50 Pembayaran hutang keluar 1.000.000');
select is((uji.rb() ->> 'piutang_lain_akhir')::bigint, 1500000::bigint, '51 Piutang lain akhir 1.500.000');
select is((uji.rb() ->> 'hutang_lain_akhir')::bigint, 6000000::bigint, '52 Hutang lain akhir 2.000.000 + 4.000.000');
select is((uji.rb() ->> 'hutang_lain_awal')::bigint, 3000000::bigint, '53 Hutang lama = posisi awal bulan');
select ok((uji.rb() ->> 'seimbang')::boolean, '54 Neraca seimbang dengan hutang/piutang tanpa nota');

-- ---------- Hapus ----------
select uji.masuk('admin.uji@reyoxa.test');
select throws_ok($$ select public.hapus_hutang_piutang(uji.id_hp('Pak Darto')) $$, 'P0001',
  'Hanya owner yang bisa menghapus catatan hutang/piutang', '55 Admin tidak bisa menghapus catatan');
delete from public.bayar_hutang_piutang;
select is((select count(*) from public.bayar_hutang_piutang), 2::bigint, '56 Admin tidak bisa menghapus pembayaran (RLS)');

select uji.masuk('owner.uji@reyoxa.test');
select throws_ok($$ select public.hapus_hutang_piutang(uji.id_hp('Pak Darto')) $$, 'P0001',
  'Catatan ini sudah ada pembayarannya. Hapus pembayarannya dulu.', '57 Catatan berpembayaran tidak bisa dihapus');
delete from public.bayar_hutang_piutang where hutang_piutang_id = uji.id_hp('Pak Darto');
select lives_ok($$ select public.hapus_hutang_piutang(uji.id_hp('Pak Darto')) $$, '58 Owner menghapus pembayaran lalu catatannya');
-- Kas: 55.066.000 + 2.000.000 (pinjaman batal) − 500.000 (cicilan batal) = 56.566.000
select is((uji.rb() ->> 'kas_akhir')::bigint, 56566000::bigint, '59 Kas kembali setelah catatan dihapus');
select ok((uji.rb() ->> 'seimbang')::boolean, '60 Neraca tetap seimbang setelah hapus');

-- ---------- Belum login ----------
select uji.anon();
select throws_ok($$ select count(*) from public.sisa_hutang_piutang $$, '42501', null, '61 Belum login: hutang/piutang tertutup');
select throws_ok($$ select uji.hp('Pabrik C', 'hutang', 1000) $$, '42501', null, '62 Belum login: tidak bisa mencatat');

select * from finish();
rollback;
