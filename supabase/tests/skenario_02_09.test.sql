-- Skenario uji SPEC Bagian 12 nomor 2–9, dijalankan lewat SQL.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset   -- database bersih: migration 0001–0004 + seed.sql
--   supabase test db
--
-- Semua langkah berjalan dalam satu transaksi lalu di-rollback, jadi isi database
-- tidak berubah. Syaratnya: belum ada nota/audit (stok awal hanya bisa diisi
-- sebelum ada nota) dan barang dari seed.sql sudah ada.
-- Bagian yang hanya bisa dicek di layar (terbilang, PDF) diuji di fase UI.
begin;
select plan(50);

-- ---------- Alat bantu uji (ikut di-rollback) ----------
create schema uji;
grant usage on schema uji to authenticated;

-- Meniru login Supabase: email ada di JWT, peran database = authenticated.
create function uji.masuk(p_email text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims',
    jsonb_build_object('email', p_email, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function uji.brg(p_nama text) returns bigint language sql stable as
  $$ select id from public.barang where nama = p_nama $$;
create function uji.cust(p_nama text) returns bigint language sql stable as
  $$ select id from public.customer where nama = p_nama $$;
create function uji.stok(p_nama text) returns numeric language sql stable as
  $$ select stok_kg from public.barang where nama = p_nama $$;
create function uji.nilai(p_nama text) returns bigint language sql stable as
  $$ select nilai_stok from public.barang where nama = p_nama $$;
create function uji.item(p_barang text, p_kotor numeric, p_potongan numeric, p_harga bigint,
                         p_harga_beli bigint default null) returns jsonb language sql stable as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'barang_id', uji.brg(p_barang), 'kotor_kg', p_kotor, 'potongan_kg', p_potongan,
    'harga', p_harga, 'harga_beli', p_harga_beli))
$$;
create function uji.ringkasan() returns jsonb language sql as
  $$ select public.ringkasan_bulan((now() at time zone 'Asia/Jakarta')::date) $$;

-- Hasil RPC disimpan di sini agar galat tetap tampil sebagai tes gagal, bukan menghentikan file.
create table uji.hasil (kunci text primary key, nilai jsonb);
grant select, insert on uji.hasil to authenticated;
create function uji.nota(p_kunci text) returns public.nota language sql stable as
  $$ select n.* from public.nota n where n.id = (select (nilai ->> 'id')::bigint from uji.hasil where kunci = p_kunci) $$;

insert into public.pengguna (email, nama, peran) values ('owner.uji@reyoxa.test', 'Owner Uji', 'owner');

-- ---------- Data awal (SPEC 12) ----------
select uji.masuk('owner.uji@reyoxa.test');

select lives_ok($$ update public.pengaturan set kas_awal = 50000000 where id = 1 $$,
  'Data awal: owner mengisi kas awal 50.000.000');
select is((select kas_awal from public.pengaturan where id = 1), 50000000::bigint, 'Kas awal tersimpan');
select lives_ok($$ insert into public.customer (nama) values ('Pak Slamet'), ('Pabrik C'), ('Pak Darto') $$,
  'Data awal: customer Pak Slamet, Pabrik C, Pak Darto');
select lives_ok($$ select public.set_saldo_awal(uji.brg('Tembaga'), 245.5, 120000) $$,
  'Data awal: stok awal Tembaga 245,5 kg @ 120.000');
select lives_ok($$ select public.set_saldo_awal(uji.brg('Aluminium'), 1250, 25000) $$,
  'Data awal: stok awal Aluminium 1.250 kg @ 25.000');
select is(uji.nilai('Tembaga'), 29460000::bigint, 'Nilai stok awal Tembaga 29.460.000');
select is(uji.stok('Aluminium'), 1250.0, 'Stok awal Aluminium 1.250 kg');

-- ---------- Skenario 2: nota beli Pak Slamet ----------
select lives_ok($$
  insert into uji.hasil select 'nb', public.simpan_nota(jsonb_build_object(
    'jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'),
    'items', jsonb_build_array(uji.item('Tembaga', 12.5, 0.5, 122000),
                               uji.item('Aluminium', 30, 1, 25000))))
$$, 'S2: nota beli tersimpan');
select is((uji.nota('nb')).nomor, 'NB-0001', 'S2: nomor NB-0001');
select is((uji.nota('nb')).total, 2189000::bigint, 'S2: total Rp 2.189.000');
select is((uji.nota('nb')).total_berat, 41.0, 'S2: berat bersih 41,0 kg');
select is(uji.stok('Tembaga'), 257.5, 'S2: stok Tembaga 257,5 kg');
select is(uji.nilai('Tembaga'), 30924000::bigint, 'S2: nilai stok Tembaga 30.924.000');
select is((select hpp from public.barang where nama = 'Tembaga'), 120093.20, 'S2: HPP Tembaga 120.093,20');
select is(uji.stok('Aluminium'), 1279.0, 'S2: stok Aluminium 1.279 kg');

-- ---------- Skenario 3: jual melebihi stok ----------
select throws_ok($$
  select public.simpan_nota(jsonb_build_object(
    'jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'),
    'items', jsonb_build_array(uji.item('Tembaga', 300, 0, 126000))))
$$, 'P0001', 'Stok Tembaga tidak cukup (sisa 257,5 kg)', 'S3: jual 300 kg ditolak dengan pesan sisa stok');
select is((select count(*) from public.nota where jenis = 'jual'), 0::bigint, 'S3: tidak ada nota jual tersimpan');
select is(uji.stok('Tembaga'), 257.5, 'S3: stok Tembaga tidak berubah');

-- ---------- Skenario 4: nota jual Pabrik C ----------
select lives_ok($$
  insert into uji.hasil select 'nj', public.simpan_nota(jsonb_build_object(
    'jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'),
    'items', jsonb_build_array(uji.item('Tembaga', 57.5, 0, 126000))))
$$, 'S4: nota jual tersimpan');
select is((uji.nota('nj')).nomor, 'NJ-0001', 'S4: nomor NJ-0001 (nomor dari S3 tidak terpakai)');
select is((uji.nota('nj')).total, 7245000::bigint, 'S4: total 7.245.000');
select is((select sum(hpp_keluar) from public.nota_item where nota_id = (uji.nota('nj')).id), 6905359::numeric,
  'S4: HPP keluar 6.905.359');
select is((uji.nota('nj')).untung, 339641::bigint, 'S4: untung 339.641');
select is(uji.stok('Tembaga'), 200.0, 'S4: stok Tembaga 200,0 kg');

-- ---------- Skenario 5: transaksi langsung Pak Darto → Pabrik C ----------
select lives_ok($$
  insert into uji.hasil select 'nl', public.simpan_nota(jsonb_build_object(
    'jenis', 'langsung', 'penjual_id', uji.cust('Pak Darto'), 'pembeli_id', uji.cust('Pabrik C'),
    'items', jsonb_build_array(uji.item('Tembaga', 40, 0, 126000, 120000))))
$$, 'S5: transaksi langsung tersimpan');
select is((uji.nota('nl')).nomor, 'NL-0001', 'S5: nomor NL-0001');
select is((uji.nota('nl')).total, 5040000::bigint, 'S5: tagihan ke pembeli 5.040.000');
select is((uji.nota('nl')).total_beli, 4800000::bigint, 'S5: bayar ke penjual 4.800.000');
select is((uji.nota('nl')).untung, 240000::bigint, 'S5: untung 240.000');
select is(uji.stok('Tembaga'), 200.0, 'S5: stok Tembaga tetap 200,0 kg');

-- ---------- Skenario 6: audit stok ----------
select lives_ok($$
  insert into uji.hasil select 'audit', to_jsonb(public.simpan_audit(jsonb_build_object(
    'items', jsonb_build_array(
      jsonb_build_object('barang_id', uji.brg('Tembaga'), 'fisik_kg', 197.5),
      jsonb_build_object('barang_id', uji.brg('Aluminium'), 'fisik_kg', 1277)))))
$$, 'S6: audit tersimpan');
select is((select total_selisih_kg from public.audit where id = (select nilai::text::bigint from uji.hasil where kunci = 'audit')),
  -4.5, 'S6: selisih -4,5 kg');
select is((select total_selisih_rp from public.audit where id = (select nilai::text::bigint from uji.hasil where kunci = 'audit')),
  -350233::bigint, 'S6: selisih -Rp 350.233');
select is(uji.stok('Tembaga'), 197.5, 'S6: stok Tembaga disesuaikan jadi 197,5 kg');
select is(uji.stok('Aluminium'), 1277.0, 'S6: stok Aluminium disesuaikan jadi 1.277 kg');

-- ---------- Skenario 7: ringkasan bulan & neraca ----------
select is((uji.ringkasan() ->> 'laba')::bigint, 229408::bigint, 'S7: laba 229.408');
select is((uji.ringkasan() ->> 'kas_akhir')::bigint, 55296000::bigint, 'S7: kas akhir 55.296.000');
select is((uji.ringkasan() ->> 'modal_awal')::bigint, 110710000::bigint, 'S7: modal awal 110.710.000');
select is((uji.ringkasan() ->> 'total_harta')::bigint, 110939408::bigint, 'S7: total harta 110.939.408');
select is((uji.ringkasan() ->> 'total_modal_laba')::bigint, 110939408::bigint, 'S7: total modal & laba 110.939.408');
select is((uji.ringkasan() ->> 'seimbang')::boolean, true, 'S7: neraca Seimbang');

-- ---------- Skenario 8: batalkan nota beli yang sudah diikuti jual/audit ----------
select throws_ok($$ select public.batal_nota((uji.nota('nb')).id, 'Salah timbang') $$,
  'P0001', 'Sudah ada penjualan atau audit setelah nota ini. Koreksi lewat Audit stok.',
  'S8: batal NB-0001 ditolak');
select is((uji.nota('nb')).status, 'aktif', 'S8: NB-0001 tetap aktif');

-- ---------- Skenario 9: batalkan nota jual ----------
select lives_ok($$ select public.batal_nota((uji.nota('nj')).id, 'Pembeli batal') $$, 'S9: owner membatalkan NJ-0001');
select is((uji.nota('nj')).status, 'batal', 'S9: NJ-0001 berstatus batal');
select is(uji.stok('Tembaga'), 255.0, 'S9: stok Tembaga kembali 255,0 kg');
select is((uji.ringkasan() ->> 'seimbang')::boolean, true, 'S9: neraca tetap Seimbang');
select is((uji.ringkasan() ->> 'laba')::bigint, -110233::bigint, 'S9: laba jadi -110.233');

-- ---------- Konsistensi buku stok ----------
select is((select count(*) from public.barang b
            where b.nilai_stok <> (select coalesce(sum(m.nilai), 0) from public.mutasi_stok m where m.barang_id = b.id)),
  0::bigint, 'Nilai stok tiap logam = jumlah mutasi di buku stok');
select is((uji.ringkasan() ->> 'nilai_stok_akhir')::bigint, (select sum(nilai_stok) from public.barang)::bigint,
  'Nilai stok akhir di ringkasan = total nilai stok gudang');

select * from finish();
rollback;
