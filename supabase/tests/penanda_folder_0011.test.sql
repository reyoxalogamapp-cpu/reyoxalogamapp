-- Uji 0011: berkas penanda folder `.emptyFolderPlaceholder` buatan Dashboard tidak dihitung sebagai foto.
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(4);

create schema uji;
grant usage on schema uji to authenticated;
create function uji.masuk(p_email text) returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims',
    jsonb_build_object('email', p_email, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

insert into public.pengguna (email, nama, peran, aktif) values
  ('owner.uji@reyoxa.test', 'Owner Uji', 'owner', true);

-- Angka awal (berkas lain yang mungkin sudah ada di database lokal), sebagai pembanding.
create table uji.awal as
  select count(*) filter (where name not like '%\_kecil.jpg' and name not like '%.emptyFolderPlaceholder')::int as foto,
         coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint as byte
  from storage.objects where bucket_id = 'foto-stok';
grant select on uji.awal to authenticated;

insert into storage.objects (bucket_id, name, metadata) values
  ('foto-stok', '1999-01-02/.emptyFolderPlaceholder', '{"size": 0}'),
  ('foto-stok', '1999-01-03/.emptyFolderPlaceholder', '{"size": 0}'),
  ('foto-stok', '1999-01-03/c.jpg', '{"size": 90000}'),
  ('foto-stok', '1999-01-03/c_kecil.jpg', '{"size": 6000}');

select uji.masuk('owner.uji@reyoxa.test');

select is((public.pemakaian_penyimpanan() ->> 'foto_jumlah')::int, (select foto from uji.awal) + 1,
  'Penyimpanan: penanda folder tidak dihitung sebagai foto');
select is((public.pemakaian_penyimpanan() ->> 'foto_byte')::bigint, (select byte from uji.awal) + 96000,
  'Penyimpanan: ukuran foto tetap benar');
select is(
  (select count(*)::int from jsonb_array_elements(public.foto_per_hari()) e where e ->> 'tanggal' = '1999-01-02'),
  0,
  'Hapus foto lama: folder yang hanya berisi penanda tidak muncul');
select is(
  (select e from jsonb_array_elements(public.foto_per_hari()) e where e ->> 'tanggal' = '1999-01-03'),
  '{"tanggal": "1999-01-03", "foto": 1, "byte": 96000}'::jsonb,
  'Hapus foto lama: penanda di folder berisi foto tidak ikut dihitung');

select * from finish();
rollback;
