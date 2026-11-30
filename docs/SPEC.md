# Reyoxa Logam — Spesifikasi Pembangunan Aplikasi

Aplikasi web untuk **Reyoxa Logam**, usaha jual beli rongsok logam. Isinya: nota beli, nota jual, dan transaksi langsung dalam kilogram; stok bertambah dan berkurang otomatis; HPP rata-rata; audit stok dengan foto harian; buku besar stok, kas, dan neraca versi praktis; serta laporan owner.

Dokumen ini adalah instruksi untuk membangun aplikasi **dari nol**. Kerjakan berurutan sesuai **Bagian 13 (Urutan Pengerjaan)**. Semua teks di layar memakai **Bahasa Indonesia sederhana**, karena penggunanya pemilik usaha dan admin gudang, bukan orang IT.

> **Cara pakai dengan Codex**
> 1. Simpan file ini di repo sebagai `docs/SPEC.md`.
> 2. Simpan `AGENTS.md` (isi di **Bagian 15**) di root repo. Codex membacanya otomatis setiap kali mulai bekerja.
> 3. Simpan rujukan desain di `docs/ui/` (lihat **Bagian 8.1**), dan logo di `public/logo-reyoxa.png`.
> 4. Perintahkan Codex per fase, misalnya: *"Baca docs/SPEC.md, kerjakan Fase 0 saja, lalu berhenti dan laporkan."*

---

## 1. Tujuan & Prinsip

- **Lingkup tetap.** Fitur mengikuti penawaran Rp 3,9 juta (Bagian 3.1). Jangan menambah fitur dari Bagian 3.2 tanpa diminta.
- **Satu kali buka, semua beres.** Saat menulis nota, berat × harga langsung keluar. Stok, HPP, kas, dan laporan ikut berubah tanpa input ulang.
- **Harga tidak tetap.** Harga per kg diketik setiap nota, diisi otomatis dari harga terakhir dan selalu bisa diubah.
- **HP dulu, lalu tablet dan desktop.** Ketiganya wajib nyaman dipakai (Bagian 8).
- **Gratis dan tanpa server sendiri.** Frontend: **Render Static Site**. Data, login, dan file: **Supabase** (Auth + Postgres + Storage). Tidak ada backend Node/Flask.
- **Aturan penting dijaga di database.** Semua keamanan lewat **Row Level Security (RLS)**. Stok, HPP, nomor nota, dan perhitungan uang dikerjakan **fungsi Postgres** dalam satu transaksi. Browser tidak pernah mengubah stok secara langsung.
- **Nota tidak pernah diedit atau dihapus.** Kalau salah, owner **membatalkan** nota (wajib ada alasan) lalu membuat nota baru. Riwayat tetap utuh.
- **Uang selalu bilangan bulat Rupiah** (`bigint`). Berat memakai 1 angka di belakang koma (`numeric(12,1)`). Tampilan: `Rp 1.464.000`, `12,5 kg`.
- **Zona waktu Asia/Jakarta** untuk semua "hari ini", tanggal default, dan batas bulan.

---

## 2. Stack Teknologi

| Bagian | Pilihan |
| --- | --- |
| Frontend | React + Vite + TypeScript |
| Styling | Tailwind CSS (versi terbaru, lewat plugin Vite) dengan token warna di Bagian 8.2 |
| Font | Plus Jakarta Sans (Google Fonts, 400/600/700/800) |
| Routing | React Router |
| Data | `@supabase/supabase-js` v2 + TanStack Query |
| Tanggal | `date-fns` + locale `id` |
| PDF | `jspdf` + `jspdf-autotable` (dibuat di browser) |
| Foto | `<input type="file" accept="image/*" capture="environment">` + kompres di browser (canvas → JPEG) |
| PWA | `vite-plugin-pwa` (agar bisa "Tambahkan ke layar utama"; tidak perlu mode offline) |
| Tes | `vitest` untuk fungsi murni (format Rupiah/kg, parse angka, terbilang, rumus HPP) |
| Hosting | Render **Static Site** + Supabase (free tier) |

Variabel lingkungan (dibaca saat build):

```
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon key atau publishable key>
```

Kunci ini memang publik; keamanan data dijaga RLS. **Jangan pernah** memasukkan `service_role` key ke frontend atau repo.

---

## 3. Fitur

### 3.1 Termasuk

1. **Login Google** (utama) + email/password (cadangan). Hanya email terdaftar yang bisa masuk. Peran: **owner** dan **admin**.
2. **Customer**: pilih dari daftar, cari, atau **buat nama baru** langsung dari form nota.
3. **Jenis logam (barang)** dalam kg: stok, **HPP rata-rata tertimbang**, harga beli dan harga jual terakhir.
4. **Nota Beli**: stok bertambah, HPP dihitung ulang.
5. **Nota Jual**: stok berkurang, ditolak kalau stok tidak cukup, perkiraan untung (jual − HPP) langsung terlihat.
6. **Transaksi Langsung**: beli dari penjual dan jual ke pembeli sekaligus, **tanpa lewat stok**. Untungnya muncul di Audit & Laporan. Menghasilkan 2 PDF (nota beli untuk penjual, nota jual untuk pembeli).
7. **Nota PDF A4** berlogo: kirim ke WhatsApp (Web Share API), print A4, dan simpan PDF.
8. **Daftar nota**: cari, filter, buka ulang PDF, batalkan (khusus owner).
9. **Audit stok**: timbang ulang, lihat selisih kg dan Rupiah, lalu stok sistem disesuaikan.
10. **Foto stok harian** dari kamera HP, tersimpan per tanggal, bisa dilihat owner.
11. **Buku besar stok** per logam (masuk/keluar/sisa) dan **kas & neraca** versi praktis.
12. **Laporan owner** bulanan + PDF + kirim WhatsApp.
13. **Pengaturan**: data usaha, logo, kas awal, stok awal, pengguna.
14. Tampilan **HP, tablet, dan desktop**.

### 3.2 Tidak termasuk (jangan dibuat)

- Hutang/piutang, pembayaran tempo, atau cicilan.
- Biaya operasional, gaji, atau absensi.
- Akuntansi lengkap (jurnal debit/kredit, bagan akun, pajak).
- Multi cabang atau multi gudang.
- Integrasi timbangan digital, printer thermal, atau WhatsApp API berbayar.
- Mode offline penuh.
- Aplikasi Android/iOS native.

---

## 4. Istilah & Rumus (wajib dipahami sebelum koding)

| Istilah | Arti | Rumus |
| --- | --- | --- |
| Berat timbang (kotor) | Berat di timbangan | input |
| Potongan | Kotoran, air, wadah | input, boleh 0 |
| **Berat bersih** | Yang dibayar | `kotor − potongan` (harus > 0) |
| Jumlah | Nilai satu baris | `round(bersih × harga per kg)` |
| **Nilai stok** | Total modal barang di gudang | disimpan per logam (`barang.nilai_stok`, Rupiah bulat) |
| **HPP rata-rata** | Modal rata-rata per kg | `nilai_stok ÷ stok_kg` |
| Beli | Stok naik, nilai naik sebesar harga beli | `stok += bersih`, `nilai += jumlah` |
| Jual | Stok turun, nilai turun sebesar HPP | `hpp_keluar = round(bersih × nilai ÷ stok)`, `nilai −= hpp_keluar` |
| Untung jual | | `total jual − hpp_keluar` |
| Untung langsung | | `bersih × (harga jual − harga beli)` |
| Selisih audit | Barang hilang/lebih saat timbang ulang | `(fisik − sistem) × HPP` |
| **Laba bulan ini** | | `untung jual + untung langsung + selisih audit` |
| Kas | Uang tunai + rekening digabung | `kas awal + jual − beli + untung langsung + tambah modal − ambil uang` |
| **Neraca** | Harus seimbang | `Kas + Nilai stok = Modal awal bulan + tambah modal − ambil uang + Laba` |

**Kenapa menyimpan `nilai_stok`, bukan hanya HPP?** Supaya semua angka tetap bilangan bulat Rupiah dan neraca selalu seimbang tanpa selisih pembulatan. HPP tetap disimpan (`barang.hpp`, 2 desimal) hanya untuk tampilan.

**Contoh (harus cocok dengan aplikasi):**
- Tembaga stok 245,5 kg, HPP 120.000 (nilai 29.460.000).
- Nota beli: 12,5 − 0,5 = 12,0 kg × 122.000 = 1.464.000.
- Hasilnya stok 257,5 kg, nilai 30.924.000, HPP = 30.924.000 ÷ 257,5 = **Rp 120.093,20/kg**.

**Laporan memakai "untung jual" (jual − HPP), bukan "penjualan − pembelian".** Di mockup ada kartu "Selisih jual − beli"; di aplikasi kartu ini menjadi **"Untung penjualan"** dengan keterangan "penjualan − modal (HPP) barang terjual". Pembelian dan penjualan tetap ditampilkan sebagai kartu sendiri.

---

## 5. Skema Database

Simpan sebagai migration di `supabase/migrations/`. SQL di bawah **sudah diuji** di Postgres 16 dengan stub `auth.jwt()`.

### 5.1 Tabel

```sql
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
```

### 5.2 Fungsi (semua perubahan stok lewat sini)

| Fungsi | Siapa | Kegunaan |
| --- | --- | --- |
| `is_staff()`, `is_owner()` | – | Cek email login ada di `pengguna` (dan perannya) |
| `set_saldo_awal(barang_id, kg, hpp)` | owner | Isi stok awal; hanya sebelum ada nota/audit |
| `simpan_nota(jsonb)` | staff | Simpan nota beli/jual/langsung + update stok, HPP, harga terakhir, buku stok; mengembalikan `{id, nomor}` |
| `batal_nota(id, alasan)` | owner | Batalkan nota dan kembalikan stok |
| `simpan_audit(jsonb)` | staff | Simpan hasil timbang ulang dan sesuaikan stok |
| `ringkasan_bulan(date)` | owner | Semua angka Laporan, Kas, dan Neraca satu bulan |
| `ping()` | anon | Menjaga Supabase tetap aktif |

```sql
-- ===== 0002_fungsi.sql =====
create or replace function public.email_saya() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pengguna where email = public.email_saya() and aktif)
$$;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pengguna where email = public.email_saya() and aktif and peran = 'owner')
$$;

create or replace function public.ping() returns text language sql as $$ select 'ok' $$;

create or replace function public.awal_hari_jkt(d date) returns timestamptz
language sql immutable as $$ select (d::timestamp at time zone 'Asia/Jakarta') $$;

create or replace function public.nomor_baru(p_jenis text) returns text
language plpgsql security definer set search_path = public as $$
declare v_awalan text; v_no int;
begin
  update penomoran set terakhir = terakhir + 1 where jenis = p_jenis
  returning awalan, terakhir into v_awalan, v_no;
  if v_no is null then raise exception 'Jenis nota tidak dikenal: %', p_jenis; end if;
  return v_awalan || '-' || lpad(v_no::text, 4, '0');
end $$;

-- Stok awal: hanya boleh sebelum ada nota/audit. Dicatat pada tanggal_mulai.
create or replace function public.set_saldo_awal(p_barang_id bigint, p_kg numeric, p_hpp bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_mulai date; v_nilai bigint;
begin
  if not public.is_owner() then raise exception 'Hanya owner yang bisa mengisi stok awal'; end if;
  if exists (select 1 from nota) or exists (select 1 from audit) then
    raise exception 'Stok awal hanya bisa diisi sebelum ada nota atau audit. Gunakan Audit stok.';
  end if;
  if p_kg < 0 or p_hpp < 0 then raise exception 'Stok dan HPP tidak boleh negatif'; end if;
  select tanggal_mulai into v_mulai from pengaturan where id = 1;
  v_nilai := round(p_kg * p_hpp)::bigint;
  delete from mutasi_stok where barang_id = p_barang_id and sumber = 'saldo_awal';
  update barang set stok_kg = p_kg, nilai_stok = v_nilai, hpp = p_hpp where id = p_barang_id;
  if p_kg > 0 then
    insert into mutasi_stok (barang_id, tanggal, sumber, masuk_kg, sisa_kg, nilai, sisa_nilai, keterangan)
    values (p_barang_id, public.awal_hari_jkt(v_mulai), 'saldo_awal', p_kg, p_kg, v_nilai, v_nilai, 'Saldo awal');
  end if;
end $$;

-- Simpan nota beli / jual / langsung dalam SATU transaksi.
-- p = { jenis, penjual_id?, pembeli_id?, pembayaran?, catatan?,
--       items: [ { barang_id, kotor_kg, potongan_kg, harga, harga_beli? } ] }
create or replace function public.simpan_nota(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_jenis text := p ->> 'jenis';
  v_nota nota%rowtype;
  v_item jsonb;
  v_b barang%rowtype;
  v_urut int := 0;
  v_kotor numeric; v_pot numeric; v_bersih numeric;
  v_harga bigint; v_hb bigint; v_jumlah bigint; v_jumlah_beli bigint; v_hpp_keluar bigint;
  v_stok numeric; v_nilai bigint;
  v_tot_kg numeric := 0; v_tot bigint := 0; v_tot_beli bigint := 0; v_tot_hpp bigint := 0;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  if v_jenis not in ('beli', 'jual', 'langsung') then raise exception 'Jenis nota tidak dikenal'; end if;
  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'Nota belum berisi barang';
  end if;
  if jsonb_array_length(p -> 'items') > 30 then raise exception 'Maksimal 30 baris per nota'; end if;

  insert into nota (nomor, jenis, penjual_id, pembeli_id, pembayaran, catatan, dibuat_oleh)
  values (public.nomor_baru(v_jenis), v_jenis,
          case when v_jenis in ('beli', 'langsung') then (p ->> 'penjual_id')::bigint end,
          case when v_jenis in ('jual', 'langsung') then (p ->> 'pembeli_id')::bigint end,
          coalesce(p ->> 'pembayaran', 'tunai'), nullif(trim(p ->> 'catatan'), ''), public.email_saya())
  returning * into v_nota;

  for v_item in select * from jsonb_array_elements(p -> 'items') loop
    v_urut := v_urut + 1;
    v_kotor := round((v_item ->> 'kotor_kg')::numeric, 1);
    v_pot := round(coalesce((v_item ->> 'potongan_kg')::numeric, 0), 1);
    v_bersih := v_kotor - v_pot;
    v_harga := (v_item ->> 'harga')::bigint;
    v_hb := (v_item ->> 'harga_beli')::bigint;
    if v_kotor is null or v_kotor <= 0 or v_pot < 0 or v_bersih <= 0 then
      raise exception 'Baris %: berat bersih harus lebih dari 0', v_urut;
    end if;
    if v_harga is null or v_harga <= 0 then raise exception 'Baris %: harga belum diisi', v_urut; end if;

    select * into v_b from barang where id = (v_item ->> 'barang_id')::bigint and aktif for update;
    if not found then raise exception 'Baris %: jenis logam tidak ditemukan', v_urut; end if;

    v_jumlah := round(v_bersih * v_harga)::bigint;
    v_jumlah_beli := 0; v_hpp_keluar := 0;

    if v_jenis = 'beli' then
      v_stok := v_b.stok_kg + v_bersih;
      v_nilai := v_b.nilai_stok + v_jumlah;
      update barang set stok_kg = v_stok, nilai_stok = v_nilai,
             hpp = round(v_nilai / v_stok, 2), harga_beli = v_harga
       where id = v_b.id;
      insert into mutasi_stok (barang_id, tanggal, sumber, nota_id, masuk_kg, sisa_kg, nilai, sisa_nilai)
      values (v_b.id, v_nota.tanggal, 'nota_beli', v_nota.id, v_bersih, v_stok, v_jumlah, v_nilai);

    elsif v_jenis = 'jual' then
      if v_bersih > v_b.stok_kg then
        raise exception 'Stok % tidak cukup (sisa % kg)', v_b.nama, replace(v_b.stok_kg::text, '.', ',');
      end if;
      v_hpp_keluar := case when v_bersih = v_b.stok_kg then v_b.nilai_stok
                           else round(v_bersih * v_b.nilai_stok / v_b.stok_kg)::bigint end;
      v_stok := v_b.stok_kg - v_bersih;
      v_nilai := v_b.nilai_stok - v_hpp_keluar;
      update barang set stok_kg = v_stok, nilai_stok = v_nilai, harga_jual = v_harga where id = v_b.id;
      insert into mutasi_stok (barang_id, tanggal, sumber, nota_id, keluar_kg, sisa_kg, nilai, sisa_nilai)
      values (v_b.id, v_nota.tanggal, 'nota_jual', v_nota.id, v_bersih, v_stok, -v_hpp_keluar, v_nilai);

    else -- langsung: tidak lewat stok
      if v_hb is null or v_hb <= 0 then raise exception 'Baris %: harga beli belum diisi', v_urut; end if;
      v_jumlah_beli := round(v_bersih * v_hb)::bigint;
      update barang set harga_beli = v_hb, harga_jual = v_harga where id = v_b.id;
    end if;

    insert into nota_item (nota_id, urut, barang_id, kotor_kg, potongan_kg, harga, harga_beli,
                           jumlah, jumlah_beli, hpp_keluar)
    values (v_nota.id, v_urut, v_b.id, v_kotor, v_pot, v_harga,
            case when v_jenis = 'langsung' then v_hb end, v_jumlah, v_jumlah_beli, v_hpp_keluar);

    v_tot_kg := v_tot_kg + v_bersih; v_tot := v_tot + v_jumlah;
    v_tot_beli := v_tot_beli + v_jumlah_beli; v_tot_hpp := v_tot_hpp + v_hpp_keluar;
  end loop;

  update nota set total_berat = v_tot_kg, total = v_tot, total_beli = v_tot_beli,
         untung = case v_jenis when 'jual' then v_tot - v_tot_hpp
                               when 'langsung' then v_tot - v_tot_beli else 0 end
   where id = v_nota.id;

  return jsonb_build_object('id', v_nota.id, 'nomor', v_nota.nomor);
end $$;

-- Batalkan nota (owner). Nota tidak pernah dihapus atau diedit.
create or replace function public.batal_nota(p_id bigint, p_alasan text) returns void
language plpgsql security definer set search_path = public as $$
declare v_nota nota%rowtype; r record; v_stok numeric; v_nilai bigint;
begin
  if not public.is_owner() then raise exception 'Hanya owner yang bisa membatalkan nota'; end if;
  if coalesce(trim(p_alasan), '') = '' then raise exception 'Alasan batal wajib diisi'; end if;
  select * into v_nota from nota where id = p_id for update;
  if not found or v_nota.status = 'batal' then raise exception 'Nota tidak ditemukan atau sudah batal'; end if;

  if v_nota.jenis = 'beli' and exists (
       select 1 from mutasi_stok m
       where m.barang_id in (select barang_id from nota_item where nota_id = p_id)
         and m.sumber in ('nota_jual', 'audit') and m.id > (select min(id) from mutasi_stok where nota_id = p_id)) then
    raise exception 'Sudah ada penjualan atau audit setelah nota ini. Koreksi lewat Audit stok.';
  end if;

  for r in select i.* from nota_item i where i.nota_id = p_id order by i.urut loop
    select stok_kg, nilai_stok into v_stok, v_nilai from barang where id = r.barang_id for update;
    if v_nota.jenis = 'beli' then
      v_stok := v_stok - r.bersih_kg; v_nilai := v_nilai - r.jumlah;
      update barang set stok_kg = v_stok, nilai_stok = v_nilai,
             hpp = case when v_stok > 0 then round(v_nilai / v_stok, 2) else hpp end where id = r.barang_id;
      insert into mutasi_stok (barang_id, sumber, nota_id, keluar_kg, sisa_kg, nilai, sisa_nilai, keterangan)
      values (r.barang_id, 'batal_nota', p_id, r.bersih_kg, v_stok, -r.jumlah, v_nilai, 'Batal ' || v_nota.nomor);
    elsif v_nota.jenis = 'jual' then
      v_stok := v_stok + r.bersih_kg; v_nilai := v_nilai + r.hpp_keluar;
      update barang set stok_kg = v_stok, nilai_stok = v_nilai, hpp = round(v_nilai / v_stok, 2) where id = r.barang_id;
      insert into mutasi_stok (barang_id, sumber, nota_id, masuk_kg, sisa_kg, nilai, sisa_nilai, keterangan)
      values (r.barang_id, 'batal_nota', p_id, r.bersih_kg, v_stok, r.hpp_keluar, v_nilai, 'Batal ' || v_nota.nomor);
    end if;
  end loop;

  update nota set status = 'batal', alasan_batal = trim(p_alasan), dibatalkan_pada = now() where id = p_id;
end $$;

-- Audit stok: stok sistem disamakan dengan hasil timbang.
-- p = { tanggal?, catatan?, items: [ { barang_id, fisik_kg } ] }
create or replace function public.simpan_audit(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_item jsonb; v_b barang%rowtype; v_fisik numeric; v_sel numeric; v_nilai_sel bigint;
        v_nilai bigint; v_tkg numeric := 0; v_trp bigint := 0;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  insert into audit (tanggal, catatan, dibuat_oleh)
  values (coalesce((p ->> 'tanggal')::date, (now() at time zone 'Asia/Jakarta')::date),
          nullif(trim(p ->> 'catatan'), ''), public.email_saya())
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(p -> 'items') loop
    select * into v_b from barang where id = (v_item ->> 'barang_id')::bigint for update;
    if not found then raise exception 'Jenis logam tidak ditemukan'; end if;
    v_fisik := round((v_item ->> 'fisik_kg')::numeric, 1);
    if v_fisik is null or v_fisik < 0 then raise exception 'Hasil timbang % tidak valid', v_b.nama; end if;
    v_sel := v_fisik - v_b.stok_kg;
    v_nilai_sel := case when v_fisik = 0 then -v_b.nilai_stok
                        when v_b.stok_kg > 0 then round(v_sel * v_b.nilai_stok / v_b.stok_kg)::bigint
                        else round(v_sel * v_b.hpp)::bigint end;
    insert into audit_item (audit_id, barang_id, sistem_kg, fisik_kg, nilai_selisih)
    values (v_id, v_b.id, v_b.stok_kg, v_fisik, v_nilai_sel);
    if v_sel <> 0 then
      v_nilai := v_b.nilai_stok + v_nilai_sel;
      update barang set stok_kg = v_fisik, nilai_stok = v_nilai,
             hpp = case when v_fisik > 0 then round(v_nilai / v_fisik, 2) else hpp end where id = v_b.id;
      insert into mutasi_stok (barang_id, sumber, audit_id, masuk_kg, keluar_kg, sisa_kg, nilai, sisa_nilai, keterangan)
      values (v_b.id, 'audit', v_id, greatest(v_sel, 0), greatest(-v_sel, 0), v_fisik, v_nilai_sel, v_nilai, 'Audit stok');
    end if;
    v_tkg := v_tkg + v_sel; v_trp := v_trp + v_nilai_sel;
  end loop;

  update audit set total_selisih_kg = v_tkg, total_selisih_rp = v_trp where id = v_id;
  return v_id;
end $$;

-- Ringkasan satu bulan untuk Laporan Owner, Kas, dan Neraca (owner).
create or replace function public.ringkasan_bulan(p_bulan date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  t0 timestamptz := public.awal_hari_jkt(date_trunc('month', p_bulan)::date);
  t1 timestamptz := public.awal_hari_jkt((date_trunc('month', p_bulan) + interval '1 month')::date);
  d0 date := date_trunc('month', p_bulan)::date;
  d1 date := (date_trunc('month', p_bulan) + interval '1 month')::date;
  v_kas_awal_usaha bigint;
  r jsonb;
begin
  if not public.is_owner() then raise exception 'Hanya owner'; end if;
  select kas_awal into v_kas_awal_usaha from pengaturan where id = 1;

  with n as (select * from nota where status = 'aktif'),
  kas_sebelum as (
    select coalesce(v_kas_awal_usaha, 0)
      + coalesce((select sum(case jenis when 'jual' then total when 'beli' then -total else untung end)
                  from n where tanggal < t0), 0)
      + coalesce((select sum(case jenis when 'tambah_modal' then jumlah else -jumlah end)
                  from kas_lain where tanggal < d0), 0) as kas
  ),
  -- mutasi dari nota yang dibatalkan (dan baris pembatalannya) tidak dihitung
  m as (select ms.* from mutasi_stok ms left join nota x on x.id = ms.nota_id
        where ms.nota_id is null or x.status = 'aktif'),
  bulan as (
    select
      coalesce(sum(total) filter (where jenis = 'beli'), 0) as pembelian,
      coalesce(sum(total_berat) filter (where jenis = 'beli'), 0) as kg_masuk,
      coalesce(sum(total) filter (where jenis = 'jual'), 0) as penjualan,
      coalesce(sum(total_berat) filter (where jenis = 'jual'), 0) as kg_keluar,
      coalesce(sum(untung) filter (where jenis = 'jual'), 0) as untung_penjualan,
      coalesce(sum(untung) filter (where jenis = 'langsung'), 0) as untung_langsung,
      count(*) filter (where jenis = 'langsung') as jumlah_langsung
    from n where tanggal >= t0 and tanggal < t1
  ),
  aud as (
    select coalesce(sum(ai.selisih_kg), 0) as kg, coalesce(sum(ai.nilai_selisih), 0) as rp
    from audit_item ai join audit a on a.id = ai.audit_id where a.tanggal >= d0 and a.tanggal < d1
  ),
  lain as (
    select coalesce(sum(jumlah) filter (where jenis = 'tambah_modal'), 0) as tambah,
           coalesce(sum(jumlah) filter (where jenis = 'ambil_uang'), 0) as ambil
    from kas_lain where tanggal >= d0 and tanggal < d1
  ),
  stok as (
    select coalesce(sum(nilai) filter (where tanggal < t0 or sumber = 'saldo_awal'), 0) as awal,  -- saldo awal = modal pembuka
           coalesce(sum(nilai) filter (where tanggal < t1), 0) as akhir
    from m
  )
  select jsonb_build_object(
    'pembelian', b.pembelian, 'kg_masuk', b.kg_masuk,
    'penjualan', b.penjualan, 'kg_keluar', b.kg_keluar,
    'untung_penjualan', b.untung_penjualan,
    'untung_langsung', b.untung_langsung, 'jumlah_langsung', b.jumlah_langsung,
    'selisih_audit_kg', aud.kg, 'selisih_audit_rp', aud.rp,
    'laba', b.untung_penjualan + b.untung_langsung + aud.rp,
    'kas_awal', k.kas,
    'tambah_modal', l.tambah, 'ambil_uang', l.ambil,
    'kas_akhir', k.kas + b.penjualan - b.pembelian + b.untung_langsung + l.tambah - l.ambil,
    'nilai_stok_awal', s.awal, 'nilai_stok_akhir', s.akhir,
    'modal_awal', k.kas + s.awal,
    'total_harta', k.kas + b.penjualan - b.pembelian + b.untung_langsung + l.tambah - l.ambil + s.akhir,
    'total_modal_laba', k.kas + s.awal + l.tambah - l.ambil + b.untung_penjualan + b.untung_langsung + aud.rp
  ) into r
  from bulan b, aud, lain l, stok s, kas_sebelum k;

  return r || jsonb_build_object('seimbang', (r ->> 'total_harta')::bigint = (r ->> 'total_modal_laba')::bigint);
end $$;
```

Contoh panggilan dari frontend:

```ts
const { data, error } = await supabase.rpc('simpan_nota', { p: {
  jenis: 'beli', penjual_id: 12, pembayaran: 'tunai',
  items: [
    { barang_id: 1, kotor_kg: 12.5, potongan_kg: 0.5, harga: 122000 },
    { barang_id: 3, kotor_kg: 30,   potongan_kg: 1,   harga: 25000 },
  ],
}});
// data = { id: 41, nomor: 'NB-0012' }
// Transaksi langsung: jenis 'langsung', penjual_id + pembeli_id, setiap item punya harga (jual) dan harga_beli.
```

Pesan `error.message` dari fungsi sudah berbahasa Indonesia (mis. *"Stok Tembaga tidak cukup (sisa 245,5 kg)"*). Tampilkan apa adanya di toast/kotak merah. Error jaringan diganti "Koneksi terputus, coba lagi.".

**Buku stok** (halaman Buku Besar) dibaca langsung dari `mutasi_stok`:
- Saldo awal bulan: `sisa_kg` baris terakhir sebelum tanggal 1 (atau 0).
- Lalu semua baris bulan itu, urut `id`. Tampilkan `nota.nomor · customer` sebagai keterangan.
- Baris `batal_nota` diberi label "Batal NB-xxxx".

### 5.3 RLS & hak akses

```sql
-- ===== 0003_rls.sql =====
alter table public.pengaturan  enable row level security;
alter table public.pengguna    enable row level security;
alter table public.customer    enable row level security;
alter table public.barang      enable row level security;
alter table public.penomoran   enable row level security;
alter table public.nota        enable row level security;
alter table public.nota_item   enable row level security;
alter table public.audit       enable row level security;
alter table public.audit_item  enable row level security;
alter table public.mutasi_stok enable row level security;
alter table public.kas_lain    enable row level security;
alter table public.foto_stok   enable row level security;

-- Tidak ada akses untuk anon sama sekali
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- Tabel yang HANYA diubah lewat fungsi (simpan_nota, batal_nota, simpan_audit, set_saldo_awal)
revoke insert, update, delete on public.nota, public.nota_item, public.audit, public.audit_item,
       public.mutasi_stok, public.penomoran from authenticated;
create policy staff_baca on public.nota        for select to authenticated using (public.is_staff());
create policy staff_baca on public.nota_item   for select to authenticated using (public.is_staff());
create policy staff_baca on public.audit       for select to authenticated using (public.is_staff());
create policy staff_baca on public.audit_item  for select to authenticated using (public.is_staff());
create policy staff_baca on public.mutasi_stok for select to authenticated using (public.is_staff());

-- Barang: stok/nilai/HPP tidak bisa diubah langsung (izin per kolom)
revoke insert, update, delete on public.barang from authenticated;
grant insert (nama, warna, urutan, harga_beli, harga_jual) on public.barang to authenticated;
grant update (nama, warna, urutan, harga_beli, harga_jual, aktif) on public.barang to authenticated;
create policy staff_baca  on public.barang for select to authenticated using (public.is_staff());
create policy owner_tambah on public.barang for insert to authenticated with check (public.is_owner());
create policy staff_ubah  on public.barang for update to authenticated
  using (public.is_staff()) with check (public.is_staff());   -- admin boleh ubah harga hari ini

-- Customer: semua staff boleh tambah & ubah, tidak boleh hapus (nonaktifkan saja)
revoke delete on public.customer from authenticated;
create policy staff_baca   on public.customer for select to authenticated using (public.is_staff());
create policy staff_tambah on public.customer for insert to authenticated with check (public.is_staff());
create policy staff_ubah   on public.customer for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Pengaturan & pengguna: baca semua staff, ubah owner
revoke insert, delete on public.pengaturan from authenticated;
create policy staff_baca on public.pengaturan for select to authenticated using (public.is_staff());
create policy owner_ubah on public.pengaturan for update to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy staff_baca  on public.pengguna for select to authenticated using (public.is_staff());
create policy owner_kelola on public.pengguna for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- Kas lain (tambah modal / ambil uang): owner saja
create policy owner_semua on public.kas_lain for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- Foto stok: staff tambah & lihat, owner hapus
revoke update on public.foto_stok from authenticated;
create policy staff_baca   on public.foto_stok for select to authenticated using (public.is_staff());
create policy staff_tambah on public.foto_stok for insert to authenticated with check (public.is_staff());
create policy owner_hapus  on public.foto_stok for delete to authenticated using (public.is_owner());

-- Eksekusi fungsi: cabut dari PUBLIC & anon, beri ke authenticated
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.ping() to anon;
-- Ulangi tiga baris di atas di setiap migration yang menambah fungsi baru.
```

Ringkasan hak akses:

| Data | Admin | Owner |
| --- | --- | --- |
| Buat nota & audit, upload foto, tambah customer, ubah harga hari ini | ✓ | ✓ |
| Lihat stok, HPP, daftar nota | ✓ | ✓ |
| Batalkan nota, tambah jenis logam, stok awal, pengaturan, pengguna | – | ✓ |
| Laporan owner, Buku besar & neraca, kas lain, untung transaksi langsung | – | ✓ |

Catatan jujur: admin secara teknis bisa membaca kolom `untung` di tabel `nota`. Menyembunyikan angka untung dari admin dilakukan di UI. Angka rekap bulanan (`ringkasan_bulan`) benar-benar terkunci untuk owner di database.

### 5.4 Storage

```sql
-- ===== 0004_storage.sql =====
insert into storage.buckets (id, name, public) values
  ('aset', 'aset', true),            -- logo usaha
  ('foto-stok', 'foto-stok', false)  -- foto stok harian (privat, dibuka lewat signed URL)
on conflict (id) do nothing;

create policy aset_owner_tulis on storage.objects for insert to authenticated
  with check (bucket_id = 'aset' and public.is_owner());
create policy aset_owner_ubah on storage.objects for update to authenticated
  using (bucket_id = 'aset' and public.is_owner());
create policy aset_owner_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'aset' and public.is_owner());

create policy foto_staff_tulis on storage.objects for insert to authenticated
  with check (bucket_id = 'foto-stok' and public.is_staff());
create policy foto_staff_baca on storage.objects for select to authenticated
  using (bucket_id = 'foto-stok' and public.is_staff());
create policy foto_owner_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'foto-stok' and public.is_owner());
```

- **Logo**: `aset/logo-<timestamp>.png` (maks. 1 MB). URL publik disimpan di `pengaturan.logo_url`. Jika kosong, pakai `/logo-reyoxa.png` dari folder `public`.
- **Foto stok**: `foto-stok/<YYYY-MM-DD>/<uuid>.jpg`. Kompres dulu di browser: sisi terpanjang 1600 px, JPEG kualitas 0,7 (±200–300 KB). Setelah upload berhasil, insert ke `foto_stok`. Tampilkan dengan `createSignedUrl(path, 3600)`. Dengan free tier 1 GB, ini cukup untuk ±3.000 foto.

### 5.5 Seed

```sql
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
```

Jangan isi data nota/customer contoh di seed produksi. Untuk development boleh membuat `seed.dev.sql` terpisah dengan data contoh dari mockup (Bagian 12).

---

## 6. Login & Peran

- Halaman `/masuk`: logo besar di tengah, tombol utama **"Masuk dengan Google"** → `signInWithOAuth({ provider: 'google', options: { redirectTo: origin + '/' } })`. Ada tautan kecil **"Masuk dengan email"** (`signInWithPassword`) dan **"Lupa password?"** (`resetPasswordForEmail` → `/atur-password`).
- Setelah sesi ada, baca `pengguna` untuk email tersebut. Kalau kosong atau tidak aktif, tampilkan layar **"Akun belum terdaftar. Hubungi owner Reyoxa Logam."** dengan tombol **Keluar**, tanpa menu apa pun.
- Simpan `peran` di context. Menu dan tombol khusus owner disembunyikan untuk admin, dan rutenya juga dijaga (redirect ke Beranda).
- Sesi disimpan supabase-js, jadi tidak perlu login ulang setiap hari.

---

## 7. Halaman & Perilaku

| Rute | Halaman | Peran | Isi & perilaku |
| --- | --- | --- | --- |
| `/` | Beranda | semua | Kartu **Beli hari ini** & **Jual hari ini** (Rp + kg), 3 tombol besar (**Nota Beli**, **Nota Jual**, **Transaksi Langsung**), daftar **Stok gudang** (titik warna + kg), tombol **Audit stok**, **Nota terakhir** (5 terbaru: nomor · customer · jenis · logam · kg · total; untuk langsung tampil `+untung` hijau, khusus owner). |
| `/nota/baru?jenis=beli\|jual\|langsung` | Tulis nota | semua | Lihat 7.1. |
| `/nota/:id` | Nota tersimpan | semua | Pratinjau A4 (kertas mengecil, ketuk untuk ukuran penuh) + tombol **Kirim PDF ke WA**, **Print A4**, **Simpan PDF ke HP**. Langsung: tab **Nota jual (pembeli)** / **Nota beli (penjual)**. Owner: tombol **Batalkan nota** (dialog alasan). Nota batal diberi cap "DIBATALKAN" merah. |
| `/nota` | Daftar nota | semua | Filter jenis (chip), rentang tanggal, cari nomor/customer; daftar kartu (HP) atau tabel (desktop); paging 30. |
| `/audit` | Audit & keuntungan | semua | Lihat 7.2. |
| `/buku` | Buku besar & neraca | owner | Tab **Buku stok** / **Kas & neraca**. Lihat 7.3. |
| `/laporan` | Laporan owner | owner | Lihat 7.4. |
| `/pengaturan` | Pengaturan | owner | Data usaha (nama, alamat, WA, logo, catatan kaki nota); **Jenis logam** (tambah, warna, urutan, harga hari ini, nonaktifkan); **Stok awal** (hanya sebelum ada nota); **Kas awal & tanggal mulai**; **Customer** (edit no HP/alamat, nonaktifkan); **Pengguna** (email, nama, peran, aktif). Admin hanya bisa melihat dan mengubah **Harga hari ini** dan **Customer**. |
| `/masuk`, `/atur-password` | Login | publik | Bagian 6 |

### 7.1 Tulis nota (inti aplikasi)

Urutan di layar (sama untuk HP, tablet, dan desktop; hanya tata letaknya yang berbeda):

1. **Tab jenis**: `Beli | Jual | Langsung` (segmented control di atas latar hitam). Berpindah jenis mengosongkan baris nota (konfirmasi kalau sudah ada baris).
2. **Pihak**:
   - Beli: "Penjual (dari daftar customer)".
   - Jual: "Pembeli (dari daftar customer)".
   - Langsung: dua kolom **Penjual ▾** dan **Pembeli ▾**, tidak boleh orang yang sama.
   - Ketuk untuk membuka **pemilih customer**: bottom sheet di HP, popover di tablet/desktop. Isinya kolom cari, maks. 6 hasil (yang terbaru dipakai di atas), dan kalau teks tidak persis sama dengan nama yang ada, baris **`+ Buat nama baru "<teks>"`**. Baris ini langsung meng-insert ke `customer` lalu memilihnya.
3. **Kartu jenis logam** (grid): nama, `Stok 245,5 kg`, `HPP rata-rata 120.000`. Kartu terpilih memakai gradasi emas. Ketuk kartu untuk memilih dan mengisi harga default.
4. **Input** (keyboard angka `inputMode="decimal"`, terima koma atau titik):
   - **Berat timbang (kg)**, **Potongan kotor (kg)**.
   - Beli/Jual: **Harga beli/jual per kg (Rp, bisa diubah)**. Default: `barang.harga_beli` atau `harga_jual`. Ribuan diformat saat mengetik.
   - Langsung: **Harga beli /kg** dan **Harga jual /kg** berdampingan.
5. **Kotak hasil** (krem; berubah merah bila ada masalah), dihitung langsung saat mengetik:
   - Beli: `Bersih 12,0 kg × Rp 122.000` → **Rp 1.464.000**. Info: "Stok Tembaga jadi 257,5 kg" · "HPP rata-rata jadi Rp 120.093/kg (sebelumnya 120.000)".
   - Jual: `Bersih … × …` → total. Info: "Stok Tembaga jadi … kg" · "Perkiraan untung (jual − HPP 120.000): Rp …". Kalau bersih > stok: merah, "Stok tidak cukup! Sisa … kg", dan tombol tambah nonaktif.
   - Langsung: `Untung = 40,0 kg × (126.000 − 120.000)` → **Rp 240.000**. Info: "Bayar ke penjual Rp 4.800.000 · tagih ke pembeli Rp 5.040.000" · "Stok gudang tidak berubah".
   - Perhitungan stok/HPP di layar memperhitungkan baris yang sudah ada di nota untuk logam yang sama.
6. Tombol **+ Tambah ke Nota** (nonaktif bila bersih ≤ 0, harga kosong, atau stok kurang). Setelah ditambah, input berat dikosongkan dan harga kembali ke default.
7. **Daftar baris nota**: nama logam, `12,5 − 0,5 = 12,0 kg × 122.000`, jumlah, tombol hapus ×. Untuk langsung: `40,0 kg · beli 120.000 → jual 126.000`, `untung 240.000`.
8. **Bar bawah menempel (sticky)**: ringkasan `2 barang · 41,0 kg`, **TOTAL Rp 2.189.000** (langsung: total untung), tombol **Simpan Nota** (langsung: **Simpan 2 Nota**). Opsi pembayaran Tunai/Transfer dan catatan ada di lipatan "Lainnya".
9. Simpan → `rpc('simpan_nota')` → pindah ke `/nota/:id`. Tombol simpan dikunci selama proses agar tidak tersimpan dua kali.

Di **tablet dan desktop**, kolom kanan menampilkan **Pratinjau nota A4** yang ikut berubah saat mengetik: kop berlogo, judul, kepada, tabel, total, terbilang. Untuk langsung, di bawahnya ada catatan hijau "Nota beli ke <penjual>: Rp … · untung Rp …".

### 7.2 Audit & keuntungan

- Kartu ringkasan: **Total selisih** (kg) dan **Nilai selisih** (Rp).
- Tabel per logam: Logam | Sistem | **Timbang** (input) | Selisih (lencana: merah minus, hijau plus, abu "Pas").
- Keterangan: "Satuan kg. Setelah disimpan, stok sistem disesuaikan ke hasil timbang dan tercatat sebagai penyesuaian audit."
- **Untung transaksi langsung** (khusus owner): pemilih bulan, daftar `29 Nov · Tembaga 40,0 kg · beli 120.000 → jual 126.000 · +240.000`, dan total bulan ini.
- **Foto stok hari ini**: jumlah foto, grid thumbnail, tombol **Foto** (kamera) dengan pilihan logam (opsional). Keterangan: "Foto langsung dari kamera HP, tersimpan per tanggal dan bisa dilihat owner."
- Tombol **Simpan Audit** → `rpc('simpan_audit')`. Hanya logam yang input timbangnya diisi yang dikirim.

### 7.3 Buku besar & neraca (owner)

- Pemilih bulan. Tab **Buku stok**: chip logam, lalu tabel Tanggal · nota | Masuk | Keluar | Sisa kg. Di bawahnya: "Nilai stok Tembaga: 245,5 kg × HPP 120.000 = Rp 29.460.000". Keterangan: "Transaksi langsung tidak masuk buku stok karena barang tidak lewat gudang. Untungnya tercatat di Audit & keuntungan."
- Tab **Kas & neraca** (dari `ringkasan_bulan`):
  - **Kas bulan ini**: Kas awal bulan; + uang masuk dari nota jual; − uang keluar untuk nota beli; + untung transaksi langsung; + tambah modal; − ambil uang; = **Kas akhir**.
  - Tombol owner **Catat tambah modal / ambil uang** (form kecil ke `kas_lain`).
  - **Neraca per <tanggal>** dengan lencana **Seimbang** (hijau) atau **Tidak seimbang** (merah, seharusnya tidak pernah terjadi).
    - HARTA: Kas, Nilai stok (HPP rata-rata), Total harta.
    - MODAL & LABA: Modal awal bulan, tambah modal/ambil uang (jika ada), Laba bulan ini, Total.
  - Keterangan rumus laba: "Laba = untung penjualan … + untung langsung … − selisih audit …".
- Tombol **Simpan PDF** dan **Kirim ke Owner** (bagikan PDF).

### 7.4 Laporan owner

- Pemilih bulan.
- Kartu besar **Untung penjualan** (penjualan − HPP barang terjual).
- Kartu **Pembelian** (Rp + kg masuk), **Penjualan** (Rp + kg keluar), **Nilai stok sekarang** ("dihitung dari HPP rata-rata"), **Selisih audit** (kg + Rp, merah bila minus), **Untung transaksi langsung** ("tanpa lewat stok gudang"), dan **Laba bulan ini**.
- Tautan ke Buku besar & neraca.
- Tabel stok per logam: Logam | Stok | Nilai.
- **Riwayat foto stok**: per tanggal; ketuk tanggal untuk galeri ukuran penuh.
- Tombol **Simpan PDF** dan **Kirim WhatsApp**.

---

## 8. Desain UI/UX

Rujukan visual utama adalah mockup canvas "Gambaran Aplikasi Jual Beli Rongsok Logam" dengan tema **hitam-emas** yang mengikuti logo Reyoxa Logam (mahkota emas, monogram RX). **Ikuti tata letak, urutan, teks, dan warna mockup.** Angka di mockup hanya contoh.

### 8.1 File rujukan di repo

| File | Isi |
| --- | --- |
| `public/logo-reyoxa.png` | Logo bulat transparan 512×512 |
| `docs/ui/*.png` | Screenshot tiap papan mockup (diekspor dari canvas) |
| `docs/ui/mockup-src/*.dc.html` | Sumber HTML mockup. **Tidak bisa dijalankan langsung**; dipakai untuk menyalin warna, ukuran, jarak, teks, dan logika hitung (`renderVals()`). |

| Papan mockup | Layar di aplikasi |
| --- | --- |
| `Main` | Beranda (HP) |
| `Nota` | Tulis nota (HP) |
| `Struk` | Nota tersimpan (HP) |
| `Audit` | Audit & keuntungan |
| `Laporan` | Laporan owner |
| `BukuBesar` | Buku besar & neraca |
| `NotaTablet` | Tulis nota (tablet, dengan rail kiri) |
| `NotaDesktop` | Tulis nota (desktop, dengan sidebar) |
| `NotaPDF` | Nota A4 (acuan PDF) |
| `Alur` | Alur fitur & hubungan antar fitur |

### 8.2 Token desain

Masukkan ke `@theme` Tailwind (atau CSS variables) dan **jangan** memakai warna di luar daftar ini.

| Token | Hex | Dipakai untuk |
| --- | --- | --- |
| `hitam` | `#0B0B0B` | Header, rail tablet, sidebar desktop, kepala tabel PDF |
| `hitam-2` | `#262219` | Item menu aktif/hover di rail dan sidebar |
| `emas-terang` → `emas` | `#E8C766` → `#B8892B` | Gradasi tombol utama, kartu/chip terpilih (`linear-gradient(180deg, …)`), teks di atasnya `hitam` |
| `emas-garis` | `#C9A13B` | Garis 3 px di bawah header aplikasi |
| `emas-tua` | `#8C6A1C` | Judul nota, angka aksen, ikon aktif nav bawah |
| `emas-gelap` | `#6E5215` | Teks di kotak hasil |
| `krem` | `#F7EFD8` | Latar kotak hasil / info |
| `krem-garis` | `#E3CF95` | Garis kartu aksen |
| `latar` | `#F5F4F1` | Latar halaman, kotak info di nota |
| `putih` | `#FFFFFF` | Kartu, nav bawah |
| `garis` | `#E3E0DA` | Garis kartu, pemisah |
| `garis-2` | `#D6D2CA` | Garis input, chip tidak aktif |
| `teks` | `#1A1D21` | Teks utama |
| `teks-2` | `#5E6670` | Label, keterangan |
| `teks-3` | `#3A4149` | Teks sekunder tebal |
| `hijau` / `hijau-bg` | `#1D6B3A` / `#E3F4E9` | Untung, plus, "Seimbang" |
| `merah` / `merah-bg` | `#A11B1B` / `#FDE8E8` | Rugi, minus, stok kurang |

Warna titik logam (dari kolom `barang.warna`): Tembaga `#B4632F`, Kuningan `#C9A227`, Aluminium `#9AA3AD`, Besi `#4B5563`, Stainless `#7C8B99`.

Aturan tampilan:
- **Tipografi**: Plus Jakarta Sans. Judul halaman 20–22 px/800; angka besar 22–28 px/800; teks 14–16 px; label 12–13 px/600. Semua angka memakai `font-variant-numeric: tabular-nums`.
- **Sudut**: kartu 14–16 px, tombol/input 12 px, chip 999 px, nota/kertas 6–8 px.
- **Ukuran sentuh**: tombol dan item nav minimal 44 px; input 48 px; tombol utama 52 px.
- **Bayangan**: tipis saja (`0 1px 2px rgb(0 0 0 / .06)`), tanpa efek glow.
- **Logo**: selalu file gambar (bukan teks). Ukuran 44–52 px di header HP, 56 px di rail tablet, 44 px + nama di sidebar desktop, 104 px di nota A4.
- Fokus keyboard terlihat (ring emas 2 px), kontras teks memenuhi WCAG AA, dan setiap input punya `<label>`.

### 8.3 Tata letak per perangkat

| Perangkat | Lebar | Navigasi | Catatan |
| --- | --- | --- | --- |
| HP | < 768 px | **Header hitam** (logo + "Reyoxa Logam" + tanggal) dengan garis emas 3 px. **Nav bawah putih** 68–72 px, 5 item: Beranda, Nota, Audit, Buku, Laporan (ikon + label; aktif = `emas-tua`). Admin: Beranda, Nota, Daftar, Audit. | Satu kolom, padding 16 px. Bar total & simpan nota menempel di atas nav bawah. |
| Tablet | 768–1199 px | **Rail kiri hitam** 96 px: logo di atas, ikon + label kecil. | Tulis nota 2 kolom: form (fleksibel) + pratinjau A4 430 px di latar `#E7E3DC`. Halaman lain 2 kolom kartu. |
| Desktop | ≥ 1200 px | **Sidebar hitam** 220–240 px: logo + "Reyoxa Logam / Jual beli rongsok", menu: Beranda, Nota baru, Daftar nota, Audit & keuntungan, Buku besar & neraca, Laporan owner, Pengaturan. | Konten maks. 1440 px. Tulis nota: form kiri + pratinjau A4 kanan (maks. 700 px) dengan tombol "Simpan Nota & Print A4". |

Wajib dicek: lebar 360 px tanpa scroll horizontal, 390 px (acuan mockup), 834×1194 tablet tegak, 1194×834 tablet mendatar, dan 1440×960 desktop.

### 8.4 Komponen yang dibuat sekali dan dipakai ulang

`AppShell` (header/nav bawah/rail/sidebar sesuai lebar), `SegmentedTabs`, `CustomerPicker` (sheet/popover + buat baru), `LogamCard`, `AngkaInput` (kg/Rp, koma/titik, format ribuan), `HasilBox` (normal/peringatan), `BarisNota`, `StickyTotalBar`, `KertasA4` (pratinjau HTML nota yang sama dengan PDF), `StatCard`, `Badge` (hijau/merah/abu/emas), `MonthPicker`, `FotoGrid`, `EmptyState`, `ConfirmDialog`, `Toast`.

State kosong selalu ramah, mis. "Belum ada barang di nota ini." atau "Belum ada foto hari ini. Ketuk Foto untuk mulai."

---

## 9. Dokumen PDF

Semua PDF A4 tegak, margin 16 mm, dibuat dengan jsPDF. Font Plus Jakarta Sans di-embed (TTF di `src/assets/fonts`), atau Helvetica bila embed gagal. Nama file: `NB-0012_Pak-Slamet.pdf`.

**Nota (acuan: papan `NotaPDF`)**
1. **Kop**: logo 26 mm di kiri; "REYOXA LOGAM" 18 pt tebal; alamat dan "WA …" 9,5 pt abu. Di kanan: judul **NOTA BELI / NOTA JUAL** 22 pt tebal warna `#8C6A1C`, "No. NB-0012", "29 November 2026 · 10.24". Di bawah kop: **garis emas `#B8892B` 1 mm**.
2. **Dua kotak info** (latar `#F5F4F1`, sudut 2 mm): PENJUAL/PEMBELI (nama tebal + alamat/HP) dan PEMBAYARAN (Tunai/Transfer + "Dicatat oleh: <nama>").
3. **Tabel** (autotable): kepala latar `#0B0B0B` teks putih. Kolom: No | Jenis logam | Timbang (kg) | Potongan (kg) | Bersih (kg) | Harga/kg (Rp) | Jumlah (Rp). Angka rata kanan, garis baris `#C9C4BA`.
4. **TERBILANG** (kotak) di kiri, catatan kaki dari `pengaturan.catatan_nota`. Di kanan: Total berat bersih, **TOTAL Rp …** tebal besar.
5. **Tanda tangan** dua kolom: "Penjual," / "Pembeli," dengan nama, dan "Hormat kami," / "Reyoxa Logam".
6. Footer kecil: "Dicetak dari aplikasi Reyoxa Logam".
7. Nota batal: watermark "DIBATALKAN" merah miring.

**Transaksi langsung** menghasilkan 2 PDF dengan nomor yang sama (`NL-0003`):
- **NOTA JUAL** untuk pembeli memakai harga jual.
- **NOTA BELI** untuk penjual memakai harga beli.
- **Untung tidak pernah tercetak** di nota mana pun.

**Laporan owner** dan **Buku besar & neraca**: kop yang sama, judul "LAPORAN OWNER — NOVEMBER 2026", lalu isi kartu dalam bentuk tabel.

**Bagikan ke WhatsApp**: `navigator.canShare({ files: [file] })` → `navigator.share({ files, title, text: 'Nota NB-0012 dari Reyoxa Logam' })`. Kalau tidak didukung (desktop), unduh PDF lalu buka `https://wa.me/?text=…`.

**Print A4**: buka PDF di tab baru (`doc.output('bloburl')`) lalu panggil print. Atau cetak elemen `KertasA4` dengan CSS `@page { size: A4; margin: 0 }`.

Terbilang: fungsi `terbilang(n)` di `src/lib/terbilang.ts` dengan unit test. Contoh: 2.189.000 → "Dua juta seratus delapan puluh sembilan ribu rupiah".

---

## 10. Struktur Folder

```
reyoxa-logam/
├─ AGENTS.md
├─ docs/
│  ├─ SPEC.md
│  └─ ui/                 # screenshot + mockup-src (rujukan, tidak di-build)
├─ public/
│  └─ logo-reyoxa.png
├─ supabase/
│  ├─ migrations/0001_skema.sql … 0004_storage.sql
│  └─ seed.sql
├─ src/
│  ├─ main.tsx, App.tsx, routes.tsx
│  ├─ lib/       supabase.ts, format.ts (rupiah, kg, parseAngka), terbilang.ts, hitung.ts (rumus Bagian 4), pdf/
│  ├─ hooks/     useSesi.ts, usePeran.ts, queries/*.ts
│  ├─ components/ (Bagian 8.4)
│  ├─ pages/     Beranda, NotaBaru, NotaDetail, DaftarNota, Audit, BukuBesar, Laporan, Pengaturan, Masuk, AturPassword, BelumTerdaftar
│  ├─ assets/fonts/
│  └─ types/database.ts   # hasil `supabase gen types typescript`
├─ render.yaml
├─ .env.example
└─ .github/workflows/ping.yml
```

`src/lib/hitung.ts` meniru rumus database (untuk pratinjau di layar) dan diuji dengan angka contoh Bagian 4 dan 12. **Database tetap sumber kebenaran**; setelah simpan, tampilkan angka dari hasil query.

---

## 11. Deploy & Pengaturan Layanan

### 11.1 Supabase

1. Buat proyek baru (region **Southeast Asia (Singapore)**).
2. Jalankan migration `0001`–`0004` lalu `seed.sql`, lewat SQL Editor atau `supabase db push`. **Ganti email di seed** dengan email asli owner.
3. **Authentication → Providers → Google**: aktifkan, lalu isi Client ID & Secret.
4. **Authentication → URL Configuration**: Site URL `https://<nama>.onrender.com`; Redirect URLs `https://<nama>.onrender.com/**` dan `http://localhost:5173/**`.
5. Login pertama owner → Pengaturan → isi alamat, WA, kas awal, tanggal mulai, dan **stok awal** tiap logam **sebelum** membuat nota pertama.

### 11.2 Google Cloud (OAuth)

1. Buat proyek di Google Cloud Console → **OAuth consent screen** (External, nama aplikasi "Reyoxa Logam").
2. **Credentials → Create OAuth client ID → Web application**.
3. Authorized JavaScript origins: `https://<nama>.onrender.com`, `http://localhost:5173`.
4. Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`.
5. Salin Client ID & Secret ke Supabase.

### 11.3 Render (Static Site)

```yaml
services:
  - type: web
    runtime: static
    name: reyoxa-logam
    buildCommand: npm ci && npm run build
    staticPublishPath: dist
    envVars:
      - key: VITE_SUPABASE_URL
        sync: false
      - key: VITE_SUPABASE_ANON_KEY
        sync: false
    routes:
      - type: rewrite
        source: /*
        destination: /index.html
    headers:
      - path: /*
        name: X-Frame-Options
        value: DENY
```

Rewrite `/* → /index.html` wajib agar refresh di `/nota/12` tidak 404. Variabel `VITE_*` dibaca saat build, jadi **deploy ulang** setelah mengubahnya.

### 11.4 Menjaga Supabase tetap aktif

Proyek gratis berhenti sementara bila 7 hari tidak dipakai. Tambahkan `.github/workflows/ping.yml`:

```yaml
name: ping-supabase
on:
  schedule: [{ cron: "0 2 * * 1,4" }]   # Senin & Kamis 09.00 WIB
  workflow_dispatch:
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - run: |
          curl -sf -X POST "${{ secrets.SUPABASE_URL }}/rest/v1/rpc/ping" \
            -H "apikey: ${{ secrets.SUPABASE_ANON_KEY }}" \
            -H "Content-Type: application/json" -d '{}'
```

---

## 12. Skenario Uji (wajib lolos sebelum serah terima)

**Data awal**: kas awal 50.000.000; customer Pak Slamet, Pabrik C, dan Pak Darto; stok awal Tembaga 245,5 kg @ 120.000 dan Aluminium 1.250 kg @ 25.000. Angka berikut sudah dicocokkan dengan menjalankan SQL di atas.

| # | Skenario | Hasil yang diharapkan |
| --- | --- | --- |
| 1 | Login dengan email **tidak** terdaftar | Layar "Akun belum terdaftar"; semua query kosong; `simpan_nota` ditolak. |
| 2 | Nota beli Pak Slamet: Tembaga 12,5 − 0,5 @ 122.000; Aluminium 30 − 1 @ 25.000 | Nomor **NB-0001**, total **Rp 2.189.000**, 41,0 kg, terbilang "Dua juta seratus delapan puluh sembilan ribu rupiah". Tembaga stok **257,5 kg**, nilai 30.924.000, HPP **120.093,20**. Aluminium 1.279 kg. |
| 3 | Nota jual Pabrik C: Tembaga 300 kg | Ditolak: "Stok Tembaga tidak cukup (sisa 257,5 kg)". Nomor NJ tidak terpakai. |
| 4 | Nota jual Pabrik C: Tembaga 57,5 kg @ 126.000 | **NJ-0001**, total 7.245.000, HPP keluar 6.905.359, untung **339.641**. Stok 200,0 kg. |
| 5 | Langsung Pak Darto → Pabrik C: Tembaga 40 kg, beli 120.000, jual 126.000 | **NL-0001**, tagihan 5.040.000, bayar 4.800.000, untung **240.000**. Stok Tembaga tetap 200,0 kg. Dua PDF keluar dan untung tidak tercetak. |
| 6 | Audit: Tembaga 197,5; Aluminium 1.277 | Selisih **−4,5 kg / −Rp 350.233**. Stok disesuaikan. |
| 7 | `ringkasan_bulan` | Laba **229.408**, kas akhir 55.296.000, modal awal 110.710.000, total harta = total modal & laba = **110.939.408**, **Seimbang**. |
| 8 | Owner batalkan NB-0001 | Ditolak: "Sudah ada penjualan atau audit setelah nota ini…". |
| 9 | Owner batalkan NJ-0001 | Tembaga kembali 255,0 kg; neraca tetap **Seimbang**; laba jadi −110.233. |
| 10 | Admin: batalkan nota / buka Laporan / ubah `stok_kg` langsung | Semua ditolak; menu owner tidak tampil. Admin **boleh** mengubah harga hari ini. |
| 11 | Ketik "Bu Sri" di pemilih customer | Muncul "+ Buat nama baru "Bu Sri""; ketuk → tersimpan dan terpilih. Mengetik "pak slamet" tidak memunculkan buat baru. |
| 12 | Ketuk Simpan dua kali cepat | Hanya satu nota tersimpan. |
| 13 | Foto stok dari HP | Foto < 400 KB tersimpan di `foto-stok/<tanggal>/`, tampil di Audit dan Laporan owner. |
| 14 | Refresh di `/nota/1` (Render) | Halaman tetap terbuka. |
| 15 | Lebar 360 px, tablet, dan desktop 1440 | Tidak ada scroll horizontal; tata letak sesuai Bagian 8.3. |
| 16 | PDF nota | Logo, kop, garis emas, angka, dan terbilang benar; tombol Bagikan memunculkan WhatsApp di Android. |

---

## 13. Urutan Pengerjaan (per fase)

Kerjakan satu fase per sesi. Jalankan `npm run build` dan `npm test` di akhir tiap fase, lalu berhenti untuk ditinjau.

| Fase | Pekerjaan | Selesai bila |
| --- | --- | --- |
| 0 | Scaffold Vite + React + TS + Tailwind (token 8.2) + font + Router + TanStack Query; `lib/supabase.ts`; `AppShell` responsif dengan logo; `render.yaml`; `.env.example` | Shell tampil benar di 360/834/1440 px; build sukses |
| 1 | Migration 0001–0004 + seed; generate tipe TS | SQL jalan; skenario 2–9 lolos lewat SQL |
| 2 | Login Google + email, cek `pengguna`, peran, halaman Belum Terdaftar | Skenario 1 & 10 (bagian menu) lolos |
| 3 | Pengaturan: data usaha + logo, jenis logam + harga hari ini, stok awal, kas awal, customer, pengguna | CRUD jalan; logo tampil di shell |
| 4 | `lib/format.ts`, `hitung.ts`, `terbilang.ts` + unit test | Angka Bagian 4 & 12 cocok di test |
| 5 | **Tulis nota** (HP dulu, lalu tablet/desktop dengan pratinjau A4) + `CustomerPicker` | Skenario 2–5, 11, 12 lolos lewat UI |
| 6 | Nota tersimpan + PDF + Bagikan + Print + Daftar nota + Batalkan | Skenario 8, 9, 14, 16 lolos |
| 7 | Audit + foto stok | Skenario 6 & 13 lolos |
| 8 | Buku besar & neraca + kas lain + PDF | Skenario 7 lolos lewat UI |
| 9 | Laporan owner + PDF + Beranda lengkap | Angka sama dengan `ringkasan_bulan` |
| 10 | PWA manifest (ikon dari logo, `theme_color` #0B0B0B), state kosong, polish, deploy Render, workflow ping | Skenario 15 lolos; aplikasi online |

---

## 14. Aturan untuk Agen Koding

- Ikuti mockup (`docs/ui/`) untuk tata letak, teks, dan warna. Jangan memakai warna di luar token 8.2.
- Jangan menambah fitur dari Bagian 3.2 tanpa diminta.
- Teks UI dalam Bahasa Indonesia sederhana. Jangan tampilkan istilah teknis ("RLS", "RPC", kode error).
- Stok, HPP, nomor nota, dan totalnya **hanya** diubah lewat fungsi database. Jangan menulis langsung ke `nota`, `nota_item`, `mutasi_stok`, atau kolom stok `barang`.
- Perubahan database selalu lewat file migration **baru**; jangan mengedit migration yang sudah dijalankan. Setiap fungsi baru: ulangi blok `revoke/grant execute`.
- Jangan pernah mematikan RLS atau memakai `service_role` di frontend.
- Uang memakai integer; berat dibulatkan 1 desimal. Jangan memakai `float` untuk Rupiah.
- Jangan meng-commit `.env`, kunci, atau data asli klien.
- Komponen kecil dan bisa dipakai ulang; hindari library UI berat.
- Setelah tiap fase: tulis ringkasan singkat apa yang dibuat, apa yang belum, dan langkah manual untuk pemilik proyek.

---

## 15. Isi `AGENTS.md` (salin ke root repo)

```markdown
# AGENTS.md — Reyoxa Logam (aplikasi jual beli rongsok logam)

- Spesifikasi lengkap: `docs/SPEC.md`. Baca seluruhnya sebelum mengubah kode, terutama Bagian 4 (rumus) dan Bagian 8 (UI/UX).
- Rujukan desain: `docs/ui/*.png` (screenshot mockup) dan `docs/ui/mockup-src/*.dc.html` (sumber mockup: salin warna, ukuran, teks, dan logika `renderVals()`; file ini tidak dijalankan atau di-build). Logo: `public/logo-reyoxa.png`.
- Stack: React + Vite + TypeScript + Tailwind, Supabase (Auth Google/email, Postgres, Storage), deploy Render Static Site.
- Kerjakan hanya fase yang diminta (SPEC Bagian 13), lalu berhenti dan laporkan apa yang dibuat, apa yang belum, dan langkah manual.
- Teks UI: Bahasa Indonesia sederhana. Tema hitam-emas sesuai token SPEC 8.2. HP, tablet, dan desktop wajib rapi; tombol minimal 44 px.
- Stok, HPP, nomor nota, dan total hanya lewat RPC `simpan_nota`, `batal_nota`, `simpan_audit`, `set_saldo_awal`. Jangan menulis langsung ke tabel nota/mutasi/stok.
- Keamanan: semua tabel memakai RLS (`is_staff()` / `is_owner()`). Jangan pernah memakai service_role key di frontend.
- Uang = integer Rupiah; berat = 1 desimal. Format tampilan `Rp 1.464.000` dan `12,5 kg`. Zona waktu Asia/Jakarta.
- Database: ubah lewat migration baru di `supabase/migrations/`; jangan mengedit migration lama.
- Perintah: `npm run dev`, `npm run build`, `npm test`.
```
