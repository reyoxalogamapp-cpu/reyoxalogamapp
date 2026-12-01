-- Uji foto stok (SPEC 5.3, 5.4, skenario 13) — aturan database dan Storage.
-- Unggah berkas sungguhan (kompres < 400 KB, signed URL) diuji lewat aplikasi (E2E).
--
-- Cara menjalankan (Supabase lokal, butuh Docker):
--   supabase db reset
--   supabase test db
begin;
select plan(19);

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

-- ---------- Bucket ----------
select is((select public from storage.buckets where id = 'foto-stok'), false, 'Bucket foto-stok privat (dibuka lewat signed URL)');
select is((select file_size_limit from storage.buckets where id = 'foto-stok'), 409600::bigint, 'Bucket menolak berkas di atas 400 KB');
select is((select allowed_mime_types from storage.buckets where id = 'foto-stok'), array['image/jpeg'], 'Bucket hanya menerima JPEG');

-- ---------- Admin mengambil foto ----------
select uji.masuk('admin.uji@reyoxa.test');
select lives_ok($$ insert into public.foto_stok (path, barang_id) values ('2026-12-01/a.jpg', (select id from public.barang where nama = 'Tembaga')) $$,
  'S13: admin mencatat foto stok');
select is((select tanggal from public.foto_stok where path = '2026-12-01/a.jpg'), (now() at time zone 'Asia/Jakarta')::date,
  'Tanggal foto diisi server (hari ini, Jakarta)');
select is((select dibuat_oleh from public.foto_stok where path = '2026-12-01/a.jpg'), 'admin.uji@reyoxa.test',
  'Pengunggah diisi server dari email login');
select throws_ok($$ insert into public.foto_stok (path, tanggal) values ('2026-11-01/b.jpg', '2026-11-01') $$, '42501', null,
  'Tanggal foto tidak bisa dimundurkan dari aplikasi');
select throws_ok($$ insert into public.foto_stok (path, dibuat_oleh) values ('2026-12-01/c.jpg', 'owner.uji@reyoxa.test') $$, '42501', null,
  'Foto tidak bisa diatasnamakan orang lain');
select throws_ok($$ update public.foto_stok set barang_id = null $$, '42501', null, 'Catatan foto tidak bisa diubah');
select is((select count(*) from public.foto_stok), 1::bigint, 'Admin melihat foto stok');
delete from public.foto_stok;
select is((select count(*) from public.foto_stok), 1::bigint, 'Admin tidak bisa menghapus foto (khusus owner)');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('foto-stok', '2026-12-01/a.jpg') $$,
  'Admin boleh mengunggah ke foto-stok');
select is((select count(*) from storage.objects where bucket_id = 'foto-stok'), 1::bigint, 'Admin bisa membuka berkas foto');

-- ---------- Bukan staff ----------
select uji.masuk('orang.asing@contoh.test');
select is((select count(*) from public.foto_stok), 0::bigint, 'Email tak terdaftar tidak melihat foto');
select throws_ok($$ insert into public.foto_stok (path) values ('2026-12-01/x.jpg') $$, '42501', null,
  'Email tak terdaftar tidak bisa mencatat foto');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('foto-stok', '2026-12-01/x.jpg') $$, '42501', null,
  'Email tak terdaftar tidak bisa mengunggah foto');
select is((select count(*) from storage.objects where bucket_id = 'foto-stok'), 0::bigint, 'Email tak terdaftar tidak bisa membuka berkas foto');

select uji.tamu();
select throws_ok($$ insert into public.foto_stok (path) values ('2026-12-01/y.jpg') $$, '42501', null, 'Tamu tidak bisa mencatat foto');

-- ---------- Owner menghapus ----------
select uji.masuk('owner.uji@reyoxa.test');
delete from public.foto_stok where path = '2026-12-01/a.jpg';
select is((select count(*) from public.foto_stok), 0::bigint, 'Owner bisa menghapus foto');

select * from finish();
rollback;
