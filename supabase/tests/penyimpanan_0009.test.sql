-- Uji pemakaian_penyimpanan() (0009): angka ruang penyimpanan untuk owner & admin.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(9);

create schema uji;
grant usage on schema uji to authenticated, anon;
create function uji.masuk(p_email text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims',
    jsonb_build_object('email', p_email, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function uji.tamu() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true),
  ('admin.uji@reyoxa.test', 'Admin Uji', 'admin', true);

-- Angka sebelum file contoh ditambahkan (database lokal bisa sudah berisi file).
create table uji.dasar as
select
  -- sum(bigint) bertipe numeric; di-cast supaya is() membandingkan bigint dengan bigint
  coalesce(sum((metadata ->> 'size')::bigint) filter (where bucket_id = 'foto-stok'), 0)::bigint as foto,
  count(*) filter (where bucket_id = 'foto-stok' and name not like '%\_kecil.jpg') as jumlah,
  coalesce(sum((metadata ->> 'size')::bigint) filter (where bucket_id <> 'foto-stok'), 0)::bigint as lain
from storage.objects;
grant select on uji.dasar to authenticated;

-- 2 foto (masing-masing foto besar + gambar mini) dan 1 logo; ukuran di metadata seperti yang ditulis Storage.
insert into storage.objects (bucket_id, name, metadata) values
  ('foto-stok', '2026-12-01/uji-a.jpg', '{"size": 200000}'),
  ('foto-stok', '2026-12-01/uji-a_kecil.jpg', '{"size": 10000}'),
  ('foto-stok', '2026-12-02/uji-b.jpg', '{"size": 150000}'),
  ('foto-stok', '2026-12-02/uji-b_kecil.jpg', '{"size": 8000}'),
  ('aset', 'logo-uji.png', '{"size": 52000}');

-- ---------- Izin fungsi ----------
select is((select prosecdef from pg_proc where oid = 'public.pemakaian_penyimpanan()'::regprocedure), true,
  'Fungsi berjalan sebagai pemilik (staff tidak perlu izin baca semua file)');
select is(has_function_privilege('anon', 'public.pemakaian_penyimpanan()', 'execute'), false, 'Tamu tidak bisa memanggil');
select is(has_function_privilege('authenticated', 'public.pemakaian_penyimpanan()', 'execute'), true, 'Pengguna login boleh memanggil');

-- ---------- Owner ----------
select uji.masuk('owner.uji@reyoxa.test');
select is((public.pemakaian_penyimpanan() ->> 'foto_byte')::bigint, (select foto from uji.dasar) + 368000,
  'Owner: ukuran foto = foto besar + gambar mini');
select is((public.pemakaian_penyimpanan() ->> 'foto_jumlah')::bigint, (select jumlah from uji.dasar) + 2,
  'Owner: jumlah foto tidak menghitung gambar mini');
select is((public.pemakaian_penyimpanan() ->> 'lain_byte')::bigint, (select lain from uji.dasar) + 52000,
  'Owner: logo dihitung di file lain');

-- ---------- Admin, orang asing, tamu ----------
select uji.masuk('admin.uji@reyoxa.test');
select is((public.pemakaian_penyimpanan() ->> 'foto_jumlah')::bigint, (select jumlah from uji.dasar) + 2,
  'Admin juga bisa melihat pemakaian penyimpanan');
select uji.masuk('orang.asing@contoh.test');
select throws_ok($$ select public.pemakaian_penyimpanan() $$, '42501', null, 'Email tak terdaftar ditolak');
select uji.tamu();
select throws_ok($$ select public.pemakaian_penyimpanan() $$, '42501', null, 'Tamu (belum login) ditolak');

select * from finish();
rollback;
