-- Uji foto_per_hari() (0010): ringkasan foto per tanggal untuk "Hapus foto lama" (khusus owner).
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(7);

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

-- Tanggal jauh di masa lalu supaya tidak bercampur dengan berkas lain di database lokal.
insert into storage.objects (bucket_id, name, metadata) values
  ('foto-stok', '1999-01-02/a.jpg', '{"size": 200000}'),
  ('foto-stok', '1999-01-02/a_kecil.jpg', '{"size": 10000}'),
  ('foto-stok', '1999-01-02/b.jpg', '{"size": 150000}'),
  ('foto-stok', '1999-01-02/b_kecil.jpg', '{"size": 8000}'),
  ('foto-stok', '1999-01-03/c.jpg', '{"size": 90000}'),
  ('aset', '1999-01-02/bukan-foto.png', '{"size": 52000}');

select is(has_function_privilege('anon', 'public.foto_per_hari()', 'execute'), false, 'Tamu tidak bisa memanggil');

select uji.masuk('owner.uji@reyoxa.test');
select is(
  (select e from jsonb_array_elements(public.foto_per_hari()) e where e ->> 'tanggal' = '1999-01-02'),
  '{"tanggal": "1999-01-02", "foto": 2, "byte": 368000}'::jsonb,
  'Owner: 2 foto (gambar mini tidak dihitung), ukuran foto + gambar mini, berkas bucket aset tidak ikut');
select is(
  (select e from jsonb_array_elements(public.foto_per_hari()) e where e ->> 'tanggal' = '1999-01-03'),
  '{"tanggal": "1999-01-03", "foto": 1, "byte": 90000}'::jsonb,
  'Owner: tanggal lain terpisah');
select is(
  (select (public.foto_per_hari() -> 0 ->> 'tanggal')),
  (select min(split_part(name, '/', 1)) from storage.objects
    where bucket_id = 'foto-stok' and name not like '%.emptyFolderPlaceholder'),
  'Urut dari tanggal paling lama');

select uji.masuk('admin.uji@reyoxa.test');
select throws_ok($$ select public.foto_per_hari() $$, '42501', null, 'Admin tidak bisa (hapus foto khusus owner)');
select uji.masuk('orang.asing@contoh.test');
select throws_ok($$ select public.foto_per_hari() $$, '42501', null, 'Email tak terdaftar ditolak');
select uji.tamu();
select throws_ok($$ select public.foto_per_hari() $$, '42501', null, 'Tamu (belum login) ditolak');

select * from finish();
rollback;
