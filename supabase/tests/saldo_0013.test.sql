-- Uji 0013: saldo customer tanpa nota (saldo pembeli & saldo saya di penjual), dipakai memotong nota,
-- melunasi sisa DP, dikembalikan, dan masuk kas & neraca.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(66);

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
create function uji.saldo(p_cust text, p_pihak text, p_jenis text, p_jumlah bigint, p_tanggal date default null) returns bigint
language sql as $$
  select public.simpan_saldo(jsonb_build_object('customer_id', uji.cust(p_cust), 'pihak', p_pihak,
    'jenis', p_jenis, 'jumlah', p_jumlah, 'tanggal', p_tanggal, 'keterangan', 'uji'))
$$;
create function uji.sisa_saldo(p_cust text, p_pihak text) returns bigint language sql stable as
  $$ select coalesce((select saldo from public.saldo_customer where customer_id = uji.cust(p_cust) and pihak = p_pihak), 0) $$;
create function uji.sisa(p_nomor text, p_pihak text) returns bigint language sql stable as
  $$ select sisa from public.sisa_nota where nomor = p_nomor and pihak = p_pihak $$;
create function uji.lunasi(p_nomor text, p_pihak text, p_jumlah bigint, p_dari_saldo boolean) returns bigint
language sql as $$
  select public.simpan_pelunasan(jsonb_build_object('nota_id', uji.nota(p_nomor),
    'pihak', p_pihak, 'jumlah', p_jumlah, 'dari_saldo', p_dari_saldo))
$$;
create function uji.id_saldo(p_cust text, p_jenis text) returns bigint language sql stable as
  $$ select max(id) from public.saldo where customer_id = uji.cust(p_cust) and jenis = p_jenis $$;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true),
  ('admin.uji@reyoxa.test', 'Admin Uji', 'admin', true);
update public.pengaturan set kas_awal = 50000000,
  tanggal_mulai = date_trunc('month', (now() at time zone 'Asia/Jakarta'))::date where id = 1;
insert into public.customer (nama) values ('Pabrik C'), ('Koh Andi'), ('Pak Slamet'), ('Pak Darto');

select uji.masuk('owner.uji@reyoxa.test');
select public.set_saldo_awal(uji.brg('Tembaga'), 245.5, 120000);

-- ---------- Catat saldo ----------
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select uji.saldo('Pabrik C', 'pembeli', 'setor', 10000000) $$, '1 Admin: Pabrik C menitip saldo 10.000.000');
select lives_ok($$ select uji.saldo('Pak Slamet', 'penjual', 'setor', 3000000) $$, '2 Admin: beri saldo 3.000.000 ke Pak Slamet');
select throws_ok($$ select uji.saldo('Koh Andi', 'pembeli', 'awal', 2000000) $$, 'P0001',
  'Saldo lama hanya bisa diisi owner', '3 Admin tidak bisa mengisi saldo lama');
select throws_ok($$ select uji.saldo('Pabrik C', 'pembeli', 'kembali', 10000001) $$, 'P0001',
  'Jumlah dikembalikan tidak boleh lebih dari saldo', '4 Pengembalian lebih dari saldo ditolak');
select throws_ok($$ select uji.saldo('Pabrik C', 'pembeli', 'setor', 1000, uji.hari_ini() + 1) $$, 'P0001',
  'Tanggal tidak boleh lewat hari ini', '5 Tanggal besok ditolak');
select throws_ok($$ select uji.saldo('Pabrik C', 'pembeli', 'setor', 1000,
    (select tanggal_mulai - 1 from public.pengaturan where id = 1)) $$, 'P0001',
  'Tanggal tidak boleh sebelum tanggal mulai pembukuan', '6 Tanggal sebelum mulai pembukuan ditolak');
select throws_ok($$ select uji.saldo('Pabrik C', 'pembeli', 'setor', 0) $$, 'P0001',
  'Jumlah saldo harus lebih dari 0', '7 Jumlah 0 ditolak');
select throws_ok($$ select public.simpan_saldo(jsonb_build_object('customer_id', -1, 'pihak', 'pembeli', 'jenis', 'setor', 'jumlah', 5)) $$,
  'P0001', 'Customer tidak ditemukan', '8 Customer tidak ada ditolak');
select throws_ok($$ select uji.saldo('Pabrik C', 'pemilik', 'setor', 5) $$, 'P0001',
  'Pihak saldo tidak dikenal', '9 Pihak salah ditolak');
select throws_ok($$ insert into public.saldo (customer_id, pihak, jenis, tanggal, jumlah, dibuat_oleh)
  values (uji.cust('Pabrik C'), 'pembeli', 'setor', uji.hari_ini(), 5, 'x') $$, '42501', null,
  '10 Admin tidak bisa menulis langsung ke tabel saldo');
select throws_ok($$ delete from public.saldo $$, '42501', null, '11 Admin tidak bisa menghapus langsung dari tabel saldo');
select throws_ok($$ select public.hapus_saldo(uji.id_saldo('Pabrik C', 'setor')) $$, 'P0001',
  'Hanya owner yang bisa menghapus saldo', '12 Admin tidak bisa menghapus catatan saldo');

select uji.masuk('owner.uji@reyoxa.test');
select lives_ok($$ select uji.saldo('Koh Andi', 'pembeli', 'awal', 2000000, uji.hari_ini()) $$, '13 Owner: saldo lama Koh Andi 2.000.000');
select is((select tanggal from public.saldo where jenis = 'awal'), (select tanggal_mulai from public.pengaturan where id = 1),
  '14 Saldo lama selalu bertanggal mulai pembukuan');
select is(uji.sisa_saldo('Pabrik C', 'pembeli'), 10000000::bigint, '15 Saldo pembeli Pabrik C 10.000.000');
select is(uji.sisa_saldo('Pak Slamet', 'penjual'), 3000000::bigint, '16 Saldo di Pak Slamet 3.000.000');
select is((uji.rb() ->> 'kas_akhir')::bigint, 57000000::bigint, '17 Kas 50.000.000 + titipan 10.000.000 − saldo ke penjual 3.000.000 (saldo lama tidak)');
select ok((uji.rb() ->> 'seimbang')::boolean, '18 Neraca seimbang setelah catat saldo');

-- ---------- Nota yang dipotong saldo (admin) ----------
select uji.masuk('admin.uji@reyoxa.test');
-- Dengan potongan saldo, kolom dp = uang yang dibayar saat nota (aplikasi mengisi total − saldo bila "lunas sekarang").
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'), 'potong_saldo', 5000000, 'dp', 2245000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 57.5, 'harga', 126000))))
$$, '19 NJ-0001: jual 7.245.000 dipotong saldo 5.000.000, sisa 2.245.000 dibayar saat nota (lunas)');
select throws_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'), 'potong_saldo', 2500000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 20, 'harga', 126000))))
$$, 'P0001', 'Saldo pembeli tidak cukup', '20 Potong lebih dari saldo pembeli ditolak');
select throws_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'), 'potong_saldo', 2000000, 'dp', 600000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 20, 'harga', 126000))))
$$, 'P0001', 'Potongan saldo ditambah DP tidak boleh lebih dari total nota', '21 Potong saldo + DP lebih dari total ditolak');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Koh Andi'), 'potong_saldo', 2000000, 'dp', 0,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 20, 'harga', 126000))))
$$, '22 NJ-0002: jual 2.520.000 dipotong saldo lama 2.000.000, tidak ada uang hari ini (sisa 520.000)');
select throws_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'), 'potong_saldo', 3000000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 12.5, 'potongan_kg', 0.5, 'harga', 122000))))
$$, 'P0001', 'Potongan saldo ditambah DP tidak boleh lebih dari total nota', '23 Potong saldo melebihi total nota beli ditolak');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'), 'potong_saldo', 1000000, 'dp', 200000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 12.5, 'potongan_kg', 0.5, 'harga', 122000))))
$$, '24 NB-0001: beli 1.464.000 dipotong saldo 1.000.000 + bayar 200.000 (sisa 264.000)');
select lives_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'langsung',
  'penjual_id', uji.cust('Pak Slamet'), 'pembeli_id', uji.cust('Pabrik C'),
  'potong_saldo', 3000000, 'dp', 1000000, 'potong_saldo_beli', 2000000, 'dp_beli', 2800000,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 40, 'harga', 126000, 'harga_beli', 120000))))
$$, '25 NL-0001: tagih 5.040.000 (saldo 3.000.000 + bayar 1.000.000), bayar penjual 4.800.000 (saldo 2.000.000 + 2.800.000)');
select throws_ok($$ select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'), 'potong_saldo', 1,
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', 1, 'harga', 122000))))
$$, 'P0001', 'Saldo di penjual tidak cukup', '26 Saldo di penjual habis: potong ditolak');
select is((select count(*) from public.nota), 4::bigint, '27 Nota yang ditolak tidak tersimpan');

select is(uji.sisa_saldo('Pabrik C', 'pembeli'), 2000000::bigint, '28 Saldo Pabrik C 10.000.000 − 5.000.000 − 3.000.000');
select is(uji.sisa_saldo('Koh Andi', 'pembeli'), 0::bigint, '29 Saldo lama Koh Andi habis');
select is(uji.sisa_saldo('Pak Slamet', 'penjual'), 0::bigint, '30 Saldo di Pak Slamet 3.000.000 − 1.000.000 − 2.000.000');
select is(uji.sisa('NJ-0002', 'pembeli'), 520000::bigint, '31 Sisa NJ-0002 = 2.520.000 − saldo 2.000.000 − 0');
select is((select potong_saldo from public.sisa_nota where nomor = 'NJ-0002'), 2000000::bigint, '32 Daftar sisa memuat potongan saldo');
select is(uji.sisa('NL-0001', 'pembeli'), 1040000::bigint, '33 Sisa NL-0001 dari pembeli 5.040.000 − 3.000.000 − 1.000.000');
select is(uji.sisa('NB-0001', 'penjual'), 264000::bigint, '34 Sisa NB-0001 ke penjual 1.464.000 − 1.000.000 − 200.000');
select is((select count(*) from public.sisa_nota where nomor in ('NJ-0001') or (nomor = 'NL-0001' and pihak = 'penjual')), 0::bigint,
  '35 NJ-0001 & sisi penjual NL-0001 lunas, tidak ada di daftar sisa');

-- ---------- Kas & neraca ----------
select uji.masuk('owner.uji@reyoxa.test');
select is((uji.rb() ->> 'uang_jual')::bigint, 2245000::bigint, '36 Uang nota jual = 7.245.000 − saldo 5.000.000 (NJ-0002 tanpa uang)');
select is((uji.rb() ->> 'uang_beli')::bigint, 200000::bigint, '37 Uang nota beli = 200.000');
select is((uji.rb() ->> 'uang_langsung')::bigint, -1800000::bigint, '38 Transaksi langsung 1.000.000 − 2.800.000');
select is((uji.rb() ->> 'saldo_pembeli_masuk')::bigint, 10000000::bigint, '39 Titipan pembeli bulan ini 10.000.000 (saldo lama tidak)');
select is((uji.rb() ->> 'saldo_penjual_keluar')::bigint, 3000000::bigint, '40 Saldo ke penjual bulan ini 3.000.000');
select is((uji.rb() ->> 'kas_akhir')::bigint, 57245000::bigint, '41 Kas 57.000.000 + 2.245.000 − 200.000 − 1.800.000');
select is((uji.rb() ->> 'piutang_akhir')::bigint, 1560000::bigint, '42 Piutang 520.000 + 1.040.000');
select is((uji.rb() ->> 'hutang_akhir')::bigint, 264000::bigint, '43 Hutang 264.000');
select is((uji.rb() ->> 'saldo_pembeli_awal')::bigint, 2000000::bigint, '44 Saldo pembeli awal bulan = saldo lama 2.000.000');
select is((uji.rb() ->> 'saldo_pembeli_akhir')::bigint, 2000000::bigint, '45 Saldo pembeli akhir 2.000.000');
select is((uji.rb() ->> 'saldo_penjual_akhir')::bigint, 0::bigint, '46 Saldo di penjual akhir 0');
select is((uji.rb() ->> 'modal_awal')::bigint, 77460000::bigint, '47 Modal awal = kas 50.000.000 + stok 29.460.000 − saldo lama pembeli 2.000.000');
select is((uji.rb() ->> 'laba')::bigint, 705000::bigint, '48 Laba tidak terpengaruh saldo (345.000 + 120.000 + 240.000)');
select is((uji.rb() ->> 'total_harta')::bigint, 80429000::bigint, '49 Harta = kas 57.245.000 + stok 21.624.000 + piutang 1.560.000');
select ok((uji.rb() ->> 'seimbang')::boolean, '50 Neraca seimbang dengan saldo customer');

-- ---------- Pelunasan dari saldo & pengembalian ----------
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select uji.lunasi('NL-0001', 'pembeli', 1040000, true) $$, '51 Admin: sisa NL-0001 dilunasi dari saldo Pabrik C');
select throws_ok($$ select uji.lunasi('NJ-0002', 'pembeli', 1000, true) $$, 'P0001', 'Saldo pembeli tidak cukup',
  '52 Pelunasan dari saldo yang habis ditolak');
select lives_ok($$ select uji.lunasi('NB-0001', 'penjual', 264000, false) $$, '53 Admin: sisa NB-0001 dibayar tunai');
select is(uji.sisa_saldo('Pabrik C', 'pembeli'), 960000::bigint, '54 Saldo Pabrik C 2.000.000 − 1.040.000');
select is((select count(*) from public.riwayat_saldo where customer_id = uji.cust('Pabrik C') and pihak = 'pembeli'), 4::bigint,
  '55 Riwayat Pabrik C: setor, 2 nota, 1 pelunasan');
select throws_ok($$ select uji.saldo('Pabrik C', 'pembeli', 'kembali', 960001) $$, 'P0001',
  'Jumlah dikembalikan tidak boleh lebih dari saldo', '56 Pengembalian lebih dari sisa saldo ditolak');
select lives_ok($$ select uji.saldo('Pabrik C', 'pembeli', 'kembali', 460000) $$, '57 Admin: 460.000 dikembalikan ke Pabrik C');

select uji.masuk('owner.uji@reyoxa.test');
select is((uji.rb() ->> 'kas_akhir')::bigint, 56521000::bigint, '58 Kas: pelunasan dari saldo tidak mengubah kas; −264.000 tunai; −460.000 kembali');
select is((uji.rb() ->> 'pelunasan_saldo_masuk')::bigint, 1040000::bigint, '59 Pelunasan dari saldo tercatat terpisah');
select ok((uji.rb() ->> 'seimbang')::boolean, '60 Neraca seimbang setelah pelunasan & pengembalian');
select throws_ok($$ select public.hapus_saldo(uji.id_saldo('Pabrik C', 'setor')) $$, 'P0001',
  'Saldo ini sudah terpakai. Batalkan nota atau hapus pelunasan yang memakainya dulu.', '61 Setoran yang sudah terpakai tidak bisa dihapus');
select lives_ok($$ select public.hapus_saldo(uji.id_saldo('Pabrik C', 'kembali')) $$, '62 Owner menghapus pengembalian yang salah');
select lives_ok($$ select public.batal_nota(uji.nota('NJ-0001'), 'Salah pembeli') $$, '63 Owner membatalkan NJ-0001');
select is(uji.sisa_saldo('Pabrik C', 'pembeli'), 5960000::bigint, '64 Nota batal: potongan 5.000.000 kembali ke saldo');
select ok((uji.rb() ->> 'seimbang')::boolean and (uji.rb() ->> 'kas_akhir')::bigint = 54736000,
  '65 Kas 56.521.000 + 460.000 − 2.245.000 dan neraca tetap seimbang');

-- ---------- Akses ----------
select uji.anon();
select throws_ok($$ select count(*) from public.saldo_customer $$, '42501', null, '66 Belum login: saldo customer tertutup');

select * from finish();
rollback;
