-- ===== seed.sql =====
insert into public.pengaturan (nama_usaha, alamat, no_wa, kas_awal, tanggal_mulai)
values ('REYOXA LOGAM', '[Alamat lengkap usaha]', '[Nomor WA]', 0, (now() at time zone 'Asia/Jakarta')::date)
on conflict (id) do nothing;

-- GANTI dengan email asli sebelum dijalankan
insert into public.pengguna (email, nama, peran) values
  ('owner.reyoxa@gmail.com', 'Owner Reyoxa', 'owner'),
  ('pengembang@gmail.com',   'Pengembang',   'owner')
on conflict (email) do nothing;

insert into public.barang (nama, warna, urutan) values
  ('Tembaga',   '#B4632F', 1),
  ('Kuningan',  '#C9A227', 2),
  ('Aluminium', '#9AA3AD', 3),
  ('Besi',      '#4B5563', 4),
  ('Stainless', '#7C8B99', 5)
on conflict do nothing;
