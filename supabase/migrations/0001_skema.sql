-- ===== 0001_skema.sql =====
-- Satu baris pengaturan usaha
create table public.pengaturan (
  id smallint primary key default 1 check (id = 1),
  nama_usaha text not null default 'REYOXA LOGAM',
  alamat text not null default '',
  no_wa text not null default '',
  logo_url text,
  kas_awal bigint not null default 0 check (kas_awal >= 0),
  tanggal_mulai date not null default ((now() at time zone 'Asia/Jakarta')::date),
  catatan_nota text not null default
    'Harga per kg berlaku untuk transaksi ini saja. Berat bersih = berat timbang dikurangi potongan kotoran.',
  diubah_pada timestamptz not null default now()
);

-- Daftar email yang boleh masuk
create table public.pengguna (
  email text primary key check (email = lower(email)),
  nama text not null,
  peran text not null check (peran in ('owner', 'admin')),
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

-- Penjual & pembeli (satu daftar)
create table public.customer (
  id bigint generated always as identity primary key,
  nama text not null check (length(trim(nama)) between 1 and 80),
  no_hp text,
  alamat text,
  catatan text,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);
create unique index customer_nama_unik on public.customer (lower(trim(nama)));

-- Jenis logam. Stok, nilai stok, dan HPP HANYA diubah oleh fungsi database.
create table public.barang (
  id bigint generated always as identity primary key,
  nama text not null check (length(trim(nama)) between 1 and 40),
  warna text not null default '#7C8B99',
  urutan int not null default 0,
  stok_kg numeric(12,1) not null default 0 check (stok_kg >= 0),
  nilai_stok bigint not null default 0 check (nilai_stok >= 0),
  hpp numeric(14,2) not null default 0,     -- Rp/kg, rata-rata tertimbang
  harga_beli bigint not null default 0,     -- harga beli hari ini / terakhir
  harga_jual bigint not null default 0,     -- harga jual hari ini / terakhir
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);
create unique index barang_nama_unik on public.barang (lower(trim(nama)));

create table public.penomoran (
  jenis text primary key check (jenis in ('beli', 'jual', 'langsung')),
  awalan text not null,
  terakhir int not null default 0
);
insert into public.penomoran (jenis, awalan) values ('beli', 'NB'), ('jual', 'NJ'), ('langsung', 'NL');

create table public.nota (
  id bigint generated always as identity primary key,
  nomor text not null unique,
  jenis text not null check (jenis in ('beli', 'jual', 'langsung')),
  tanggal timestamptz not null default now(),
  penjual_id bigint references public.customer (id),
  pembeli_id bigint references public.customer (id),
  pembayaran text not null default 'tunai' check (pembayaran in ('tunai', 'transfer')),
  catatan text,
  total_berat numeric(12,1) not null default 0,
  total bigint not null default 0,        -- beli: dibayar ke penjual · jual/langsung: ditagih ke pembeli
  total_beli bigint not null default 0,   -- langsung: dibayar ke penjual
  untung bigint not null default 0,       -- jual: total − HPP keluar · langsung: total − total_beli
  status text not null default 'aktif' check (status in ('aktif', 'batal')),
  alasan_batal text,
  dibatalkan_pada timestamptz,
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now(),
  constraint nota_pihak check (
    (jenis = 'beli' and penjual_id is not null and pembeli_id is null) or
    (jenis = 'jual' and pembeli_id is not null and penjual_id is null) or
    (jenis = 'langsung' and penjual_id is not null and pembeli_id is not null and penjual_id <> pembeli_id)
  )
);
create index nota_tanggal on public.nota (tanggal desc);

create table public.nota_item (
  id bigint generated always as identity primary key,
  nota_id bigint not null references public.nota (id) on delete cascade,
  urut smallint not null,
  barang_id bigint not null references public.barang (id),
  kotor_kg numeric(12,1) not null check (kotor_kg > 0),
  potongan_kg numeric(12,1) not null default 0 check (potongan_kg >= 0),
  bersih_kg numeric(12,1) generated always as (kotor_kg - potongan_kg) stored,
  harga bigint not null check (harga > 0),  -- Rp/kg tertulis di nota (beli: harga beli; jual & langsung: harga jual)
  harga_beli bigint,                        -- khusus langsung
  jumlah bigint not null,                   -- round(bersih × harga)
  jumlah_beli bigint not null default 0,    -- khusus langsung: round(bersih × harga_beli)
  hpp_keluar bigint not null default 0,     -- khusus jual: nilai stok yang keluar
  check (potongan_kg < kotor_kg)
);
create index nota_item_nota on public.nota_item (nota_id);

create table public.audit (
  id bigint generated always as identity primary key,
  tanggal date not null,
  catatan text,
  total_selisih_kg numeric(12,1) not null default 0,
  total_selisih_rp bigint not null default 0,
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now()
);

create table public.audit_item (
  id bigint generated always as identity primary key,
  audit_id bigint not null references public.audit (id) on delete cascade,
  barang_id bigint not null references public.barang (id),
  sistem_kg numeric(12,1) not null,
  fisik_kg numeric(12,1) not null check (fisik_kg >= 0),
  selisih_kg numeric(12,1) generated always as (fisik_kg - sistem_kg) stored,
  nilai_selisih bigint not null
);

-- Buku stok: setiap perubahan stok tercatat di sini (tidak pernah diedit/dihapus)
create table public.mutasi_stok (
  id bigint generated always as identity primary key,
  barang_id bigint not null references public.barang (id),
  tanggal timestamptz not null default now(),
  sumber text not null check (sumber in ('saldo_awal', 'nota_beli', 'nota_jual', 'batal_nota', 'audit')),
  nota_id bigint references public.nota (id),
  audit_id bigint references public.audit (id),
  masuk_kg numeric(12,1) not null default 0,
  keluar_kg numeric(12,1) not null default 0,
  sisa_kg numeric(12,1) not null,
  nilai bigint not null,        -- perubahan nilai stok (bertanda)
  sisa_nilai bigint not null,
  keterangan text
);
create index mutasi_barang_tanggal on public.mutasi_stok (barang_id, tanggal);

-- Uang masuk/keluar di luar nota (tambah modal / ambil uang). Tidak memengaruhi laba.
create table public.kas_lain (
  id bigint generated always as identity primary key,
  tanggal date not null default ((now() at time zone 'Asia/Jakarta')::date),
  jenis text not null check (jenis in ('tambah_modal', 'ambil_uang')),
  jumlah bigint not null check (jumlah > 0),
  keterangan text,
  dibuat_oleh text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  dibuat_pada timestamptz not null default now()
);

create table public.foto_stok (
  id bigint generated always as identity primary key,
  tanggal date not null default ((now() at time zone 'Asia/Jakarta')::date),
  barang_id bigint references public.barang (id),
  path text not null unique,           -- path di bucket 'foto-stok'
  keterangan text,
  dibuat_oleh text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  dibuat_pada timestamptz not null default now()
);
create index foto_stok_tanggal on public.foto_stok (tanggal desc);
