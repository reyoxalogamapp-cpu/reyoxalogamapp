-- Uji 0014: tablet tahan sinyal putus. Nota & audit membawa client_id sehingga kiriman ulang
-- dari antrean tidak pernah dobel; jam tablet dipakai bila tertahan < 48 jam; customer baru
-- yang diketik saat offline dikirim sebagai nama (docs/RENCANA-TABLET.md 3.1).
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(60);

-- ---------- Alat bantu uji (ikut di-rollback) ----------
create schema uji;
grant usage on schema uji to authenticated, anon;
create table uji.hasil (kunci text primary key, nilai jsonb);
grant all on uji.hasil to authenticated;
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
  $$ select id from public.customer where lower(trim(nama)) = lower(trim(p_nama)) $$;
create function uji.stok() returns numeric language sql stable as
  $$ select stok_kg from public.barang where nama = 'Tembaga' $$;
create function uji.h(p_kunci text) returns jsonb language sql stable as
  $$ select nilai from uji.hasil where kunci = p_kunci $$;
create function uji.n_client(p_client uuid) returns bigint language sql stable as
  $$ select count(*) from public.nota where client_id = p_client $$;
-- Nota jual Tembaga @130.000 ke Pabrik C; p_tambah menimpa/menambah isi (mis. potong_saldo, pembeli_nama).
create function uji.jual(p_client uuid, p_kg numeric, p_tambah jsonb default '{}') returns jsonb language sql as $$
  select public.simpan_nota(jsonb_build_object('jenis', 'jual', 'pembeli_id', uji.cust('Pabrik C'), 'client_id', p_client,
    'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', p_kg, 'harga', 130000))) || p_tambah)
$$;
-- Nota beli Tembaga @120.000 dari Pak Slamet.
create function uji.beli(p_client uuid, p_kg numeric, p_tambah jsonb default '{}') returns jsonb language sql as $$
  select public.simpan_nota(jsonb_build_object('jenis', 'beli', 'penjual_id', uji.cust('Pak Slamet'), 'client_id', p_client,
    'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'kotor_kg', p_kg, 'harga', 120000))) || p_tambah)
$$;
create function uji.simpan(p_kunci text, p_nilai jsonb) returns void language sql as
  $$ insert into uji.hasil values (p_kunci, p_nilai) on conflict (kunci) do update set nilai = excluded.nilai $$;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true),
  ('admin.uji@reyoxa.test', 'Admin Uji', 'admin', true);
-- Mulai pembukuan bulan lalu supaya nota mundur 47 jam tetap tercatat walau uji jalan tanggal 1.
update public.pengaturan set kas_awal = 50000000,
  tanggal_mulai = date_trunc('month', (now() at time zone 'Asia/Jakarta') - interval '3 days')::date where id = 1;
insert into public.customer (nama) values ('Pabrik C'), ('Pak Slamet');

select uji.masuk('owner.uji@reyoxa.test');
select public.set_saldo_awal(uji.brg('Tembaga'), 100, 120000);

-- ---------- Struktur & izin ----------
select ok(exists(select 1 from pg_indexes where schemaname = 'public' and tablename = 'nota'
  and indexdef ilike 'create unique index%(client_id)%'), '1 nota.client_id unik');
select ok(exists(select 1 from pg_indexes where schemaname = 'public' and tablename = 'audit'
  and indexdef ilike 'create unique index%(client_id)%'), '2 audit.client_id unik');
select is(has_function_privilege('anon', 'public.cari_atau_buat_customer(text)', 'execute'), false,
  '3 Anon tidak punya izin cari_atau_buat_customer');
select is(has_function_privilege('authenticated', 'public.cari_atau_buat_customer(text)', 'execute'), true,
  '4 Pengguna login punya izin cari_atau_buat_customer');

select uji.masuk('orang.asing@contoh.test');
select throws_ok($$ select public.cari_atau_buat_customer('Bu Ning') $$, 'P0001', 'Akun tidak terdaftar',
  '5 Email yang tidak terdaftar tidak bisa membuat customer');
select uji.anon();
select throws_ok($$ select public.cari_atau_buat_customer('Bu Ning') $$, '42501', null,
  '6 Belum login: cari_atau_buat_customer ditolak');

-- ---------- Customer dari nama ----------
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ select uji.simpan('ning', to_jsonb(public.cari_atau_buat_customer('Bu Ning'))) $$,
  '7 Admin: "Bu Ning" dibuat dari nama');
select is(public.cari_atau_buat_customer(' bu ning ')::text, uji.h('ning')::text,
  '8 " bu ning " menemukan customer yang sama');
select is((select count(*) from public.customer where lower(trim(nama)) = 'bu ning'), 1::bigint,
  '9 Tetap satu customer Bu Ning');
select is((select nama from public.customer where id = uji.h('ning')::text::bigint), 'Bu Ning',
  '10 Nama tersimpan seperti ketikan pertama');
select throws_ok($$ select public.cari_atau_buat_customer('   ') $$, 'P0001', 'Nama customer tidak valid',
  '11 Nama kosong ditolak');
select throws_ok($$ select public.cari_atau_buat_customer(repeat('a', 81)) $$, 'P0001', 'Nama customer tidak valid',
  '12 Nama lebih dari 80 huruf ditolak');

-- ---------- Kirim dua kali dengan client_id yang sama ----------
select lives_ok($$ select uji.simpan('a1', uji.jual('aaaaaaaa-0000-4000-8000-000000000001', 10)) $$,
  '13 Kiriman pertama: nota jual 10 kg tersimpan');
select is(uji.h('a1') ? 'sudah_ada', false, '14 Kiriman pertama tidak bertanda sudah_ada');
select lives_ok($$ select uji.simpan('a2', uji.jual('aaaaaaaa-0000-4000-8000-000000000001', 10)) $$,
  '15 Kiriman ulang (antrean) tidak galat');
select is(uji.h('a2') ->> 'sudah_ada', 'true', '16 Kiriman ulang mengembalikan sudah_ada: true');
select is(uji.h('a2') ->> 'id', uji.h('a1') ->> 'id', '17 Kiriman ulang mengembalikan id nota yang sama');
select is(uji.h('a2') ->> 'nomor', uji.h('a1') ->> 'nomor', '18 Kiriman ulang mengembalikan nomor yang sama');
select is(uji.n_client('aaaaaaaa-0000-4000-8000-000000000001'), 1::bigint, '19 Tetap satu nota');
select is(uji.stok(), 90.0, '20 Stok dikurangi sekali (100 − 10)');
select is(uji.h('a1') ->> 'nomor', 'NJ-0001', '21 Nota pertama bernomor NJ-0001');
select lives_ok($$ select uji.simpan('a3', uji.jual('aaaaaaaa-0000-4000-8000-000000000001', 50)) $$,
  '22 Kiriman ulang dengan isi berbeda tidak galat');
select ok(uji.h('a3') ->> 'id' = uji.h('a1') ->> 'id' and uji.stok() = 90.0,
  '23 Isi berbeda dengan client_id sama tetap mengembalikan nota lama; stok tidak berubah');

-- ---------- Saldo dipotong sekali ----------
select lives_ok($$ select public.simpan_saldo(jsonb_build_object('customer_id', uji.cust('Pabrik C'), 'pihak', 'pembeli',
  'jenis', 'setor', 'jumlah', 5000000)) $$, '24 Pabrik C menitip saldo 5.000.000');
select lives_ok($$ select uji.jual('bbbbbbbb-0000-4000-8000-000000000002', 20,
  '{"potong_saldo": 2000000, "dp": 600000}') $$, '25 Nota 2.600.000 dipotong saldo 2.000.000');
select lives_ok($$ select uji.simpan('b2', uji.jual('bbbbbbbb-0000-4000-8000-000000000002', 20,
  '{"potong_saldo": 2000000, "dp": 600000}')) $$, '26 Nota yang sama dikirim ulang');
select is(uji.h('b2') ->> 'sudah_ada', 'true', '27 Kiriman ulang bertanda sudah_ada');
select is((select saldo from public.saldo_customer where customer_id = uji.cust('Pabrik C') and pihak = 'pembeli'),
  3000000::bigint, '28 Saldo dipotong sekali (5.000.000 − 2.000.000)');
select ok(uji.n_client('bbbbbbbb-0000-4000-8000-000000000002') = 1 and uji.h('b2') ->> 'nomor' = 'NJ-0002',
  '29 Tetap satu nota; nomornya NJ-0002 (kiriman ulang tidak membuat nomor loncat)');

-- ---------- Tanggal dari perangkat ----------
select lives_ok(format($$ select uji.beli('cccccccc-0000-4000-8000-000000000003', 5, jsonb_build_object('tanggal', %L)) $$,
  (now() - interval '47 hours')::text), '30 Nota tertahan 47 jam tersimpan');
select is((select tanggal from public.nota where client_id = 'cccccccc-0000-4000-8000-000000000003'),
  now() - interval '47 hours', '31 Tertahan < 48 jam: jam tablet dipakai');
select is((select m.tanggal from public.mutasi_stok m join public.nota n on n.id = m.nota_id
  where n.client_id = 'cccccccc-0000-4000-8000-000000000003'), now() - interval '47 hours',
  '32 Mutasi stok ikut jam tablet');
select lives_ok(format($$ select uji.beli('dddddddd-0000-4000-8000-000000000004', 5, jsonb_build_object('tanggal', %L)) $$,
  (now() - interval '49 hours')::text), '33 Nota tertahan 49 jam tersimpan');
select is((select tanggal from public.nota where client_id = 'dddddddd-0000-4000-8000-000000000004'), now(),
  '34 Tertahan > 48 jam: diganti waktu server');
select lives_ok(format($$ select uji.beli('eeeeeeee-0000-4000-8000-000000000005', 5, jsonb_build_object('tanggal', %L)) $$,
  (now() + interval '1 day')::text), '35 Jam tablet kecepatan: nota tetap tersimpan');
select is((select tanggal from public.nota where client_id = 'eeeeeeee-0000-4000-8000-000000000005'), now(),
  '36 Tanggal di masa depan diganti waktu server');

-- ---------- Customer baru diketik saat offline ----------
select lives_ok($$ select uji.jual('ffffffff-0000-4000-8000-000000000006', 1, '{"pembeli_id": null, "pembeli_nama": " BU NING "}') $$,
  '37 Nota jual ke " BU NING " (nama, tanpa id)');
select is((select pembeli_id from public.nota where client_id = 'ffffffff-0000-4000-8000-000000000006'),
  uji.h('ning')::text::bigint, '38 Nota tersambung ke Bu Ning yang sudah ada');
select is((select count(*) from public.customer where lower(trim(nama)) = 'bu ning'), 1::bigint,
  '39 Setelah sync tetap tepat satu Bu Ning');
select lives_ok($$ select uji.beli('12121212-0000-4000-8000-000000000007', 5, '{"penjual_id": null, "penjual_nama": "Pak Baru"}') $$,
  '40 Nota beli dari customer baru "Pak Baru"');
select lives_ok($$ select uji.beli('12121212-0000-4000-8000-000000000007', 5, '{"penjual_id": null, "penjual_nama": "Pak Baru"}') $$,
  '41 Nota Pak Baru dikirim ulang');
select is((select count(*) from public.customer where lower(trim(nama)) = 'pak baru'), 1::bigint,
  '42 Customer Pak Baru dibuat sekali');
select is((select penjual_id from public.nota where client_id = '12121212-0000-4000-8000-000000000007'),
  uji.cust('Pak Baru'), '43 Nota tersambung ke Pak Baru');
select lives_ok($$ select uji.jual('13131313-0000-4000-8000-000000000008', 1, '{"pembeli_nama": "Nama Diabaikan"}') $$,
  '44 pembeli_id dan pembeli_nama sama-sama diisi');
select ok((select pembeli_id from public.nota where client_id = '13131313-0000-4000-8000-000000000008') = uji.cust('Pabrik C')
  and uji.cust('Nama Diabaikan') is null, '45 pembeli_id yang dipakai; nama tidak membuat customer baru');

-- ---------- Tanpa client_id: sama seperti 0013 ----------
select lives_ok($$ select uji.jual(null, 1) $$, '46 Nota tanpa client_id tersimpan');
select lives_ok($$ select uji.jual(null, 1) $$, '47 Nota yang sama tanpa client_id tersimpan lagi');
select is((select count(*) from public.nota where client_id is null and jenis = 'jual'), 2::bigint,
  '48 Tanpa client_id: dua kali simpan = dua nota (perilaku lama)');

-- ---------- Ditolak database tetap ditolak ----------
select throws_ok($$ select uji.jual('14141414-0000-4000-8000-000000000009', 1000) $$, 'P0001', null,
  '49 Stok kurang tetap ditolak');
select is(uji.n_client('14141414-0000-4000-8000-000000000009'), 0::bigint, '50 Nota yang ditolak tidak tersimpan');
select lives_ok($$ select uji.jual('14141414-0000-4000-8000-000000000009', 1) $$,
  '51 Setelah diubah, client_id yang sama bisa dikirim ulang');
select throws_ok($$ select uji.jual('15151515-0000-4000-8000-00000000000a', 1, '{"potong_saldo": 99000000}') $$,
  'P0001', 'Potongan saldo ditambah DP tidak boleh lebih dari total nota', '52 Potongan lebih dari total ditolak');
select throws_ok($$ select uji.jual('15151515-0000-4000-8000-00000000000a', 30, '{"potong_saldo": 3900000}') $$,
  'P0001', 'Saldo pembeli tidak cukup', '53 Saldo kurang tetap ditolak');

-- ---------- Audit tidak dobel ----------
select lives_ok($$ select uji.simpan('j1', to_jsonb(public.simpan_audit(jsonb_build_object('client_id', '16161616-0000-4000-8000-00000000000b',
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'fisik_kg', 80)))))) $$,
  '54 Audit tersimpan');
select lives_ok($$ select uji.simpan('j2', to_jsonb(public.simpan_audit(jsonb_build_object('client_id', '16161616-0000-4000-8000-00000000000b',
  'items', jsonb_build_array(jsonb_build_object('barang_id', uji.brg('Tembaga'), 'fisik_kg', 70)))))) $$,
  '55 Audit yang sama dikirim ulang');
select is(uji.h('j2'), uji.h('j1'), '56 Kiriman ulang mengembalikan audit yang sama');
select ok((select count(*) from public.audit where client_id = '16161616-0000-4000-8000-00000000000b') = 1
  and (select count(*) from public.audit_item where audit_id = uji.h('j1')::text::bigint) = 1,
  '57 Tetap satu audit dengan satu baris');
select is(uji.stok(), 80.0, '58 Stok disesuaikan sekali (hasil timbang 80 kg)');

-- ---------- Neraca ----------
select uji.masuk('owner.uji@reyoxa.test');
select is(public.ringkasan_bulan((now() at time zone 'Asia/Jakarta')::date) ->> 'seimbang', 'true',
  '59 Neraca bulan ini seimbang');
select is(public.ringkasan_bulan(((now() at time zone 'Asia/Jakarta') - interval '47 hours')::date) ->> 'seimbang', 'true',
  '60 Neraca bulan nota mundur 47 jam seimbang');

select * from finish();
rollback;
