-- ===== 0016_ubah_nota.sql =====
-- Permintaan owner 2026-12-15: nota bisa DIUBAH (nomor tetap) oleh owner & admin selama belum ada
-- aksi lain sesudahnya:
--   - nota aktif dan masih bulan ini (tanggal Jakarta);
--   - belum ada pelunasan;
--   - logam di nota itu (dan logam yang ditambahkan saat diubah) belum ikut keluar-masuk stok lain
--     sesudah nota ini (nota beli/jual, pembatalan, audit). Transaksi langsung tidak lewat stok.
-- Cara kerja: stok dari isi lama dikembalikan (baris mutasi 'ubah_nota', "Ubah NB-0001 (isi lama)"),
-- lalu isi baru dicatat persis seperti nota baru (baris nota_beli/nota_jual, keterangan "isi baru").
-- Karena tidak ada keluar-masuk lain di antaranya, stok, nilai stok, dan HPP sama persis dengan bila
-- nota langsung dibuat dengan isi baru. Buku stok tetap tidak pernah diedit/dihapus.
-- Isi sebelum diubah disimpan di nota_ubah (dibaca owner). nota.jumlah_ubah dikirim balik oleh
-- aplikasi supaya dua perangkat tidak saling menimpa.
--
-- simpan_nota dipecah: baris, pembayaran, dan saldo pindah ke isi_nota() yang dipakai simpan_nota
-- dan ubah_nota. Perilaku simpan_nota sama dengan 0015.

-- ---------------------------------------------------------------- 1) kolom & tabel

alter table public.nota
  add column jumlah_ubah int not null default 0,
  add column diubah_pada timestamptz,
  add column diubah_oleh text;

alter table public.mutasi_stok drop constraint mutasi_stok_sumber_check;
alter table public.mutasi_stok add constraint mutasi_stok_sumber_check
  check (sumber in ('saldo_awal', 'nota_beli', 'nota_jual', 'batal_nota', 'audit', 'ubah_nota'));

-- Isi nota sebelum diubah (satu baris per perubahan)
create table public.nota_ubah (
  id bigint generated always as identity primary key,
  nota_id bigint not null references public.nota (id) on delete cascade,
  ke int not null,                 -- perubahan ke-berapa (1, 2, …)
  diubah_pada timestamptz not null default now(),
  diubah_oleh text not null,
  sebelum jsonb not null           -- pihak, pembayaran, total, DP/saldo/belum lunas, baris (nama logam, berat, harga)
);
create index nota_ubah_nota on public.nota_ubah (nota_id);
alter table public.nota_ubah enable row level security;
create policy owner_baca on public.nota_ubah for select to authenticated using (public.is_owner());
revoke all on public.nota_ubah from anon, authenticated;
grant select on public.nota_ubah to authenticated;

-- ---------------------------------------------------------------- 2) isi_nota (dipakai simpan & ubah)

-- Mengisi baris nota yang sudah ada (header sudah tersimpan, belum punya baris), memperbarui stok/HPP,
-- memeriksa DP/saldo/belum lunas, lalu menulis total. p sama dengan simpan_nota.
-- p_ket null = nota baru (mutasi bertanggal nota); selain itu = keterangan mutasi, bertanggal sekarang.
create function public.isi_nota(p_nota_id bigint, p jsonb, p_ket text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_nota nota%rowtype;
  v_jenis text;
  v_item jsonb;
  v_b barang%rowtype;
  v_urut int := 0;
  v_kotor numeric; v_pot numeric; v_bersih numeric;
  v_harga bigint; v_hb bigint; v_jumlah bigint; v_jumlah_beli bigint; v_hpp_keluar bigint;
  v_stok numeric; v_nilai bigint;
  v_tot_kg numeric := 0; v_tot bigint := 0; v_tot_beli bigint := 0; v_tot_hpp bigint := 0;
  v_dp bigint := coalesce(nullif(p ->> 'dp', ''), '0')::bigint;
  v_dp_beli bigint;
  v_potong bigint := coalesce(nullif(p ->> 'potong_saldo', ''), '0')::bigint;
  v_potong_beli bigint;
  v_belum boolean := coalesce(nullif(p ->> 'belum_lunas', '')::boolean, false);
  v_belum_beli boolean;
  v_cust bigint;
  v_pihak text;
  v_tgl_mutasi timestamptz;
begin
  select * into v_nota from nota where id = p_nota_id;
  v_jenis := v_nota.jenis;
  v_dp_beli := case when v_jenis = 'langsung' then coalesce(nullif(p ->> 'dp_beli', ''), '0')::bigint else 0 end;
  v_potong_beli := case when v_jenis = 'langsung' then coalesce(nullif(p ->> 'potong_saldo_beli', ''), '0')::bigint else 0 end;
  v_belum_beli := case when v_jenis = 'langsung' then coalesce(nullif(p ->> 'belum_lunas_beli', '')::boolean, false) else false end;
  v_tgl_mutasi := case when p_ket is null then v_nota.tanggal else now() end;

  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'Nota belum berisi barang';
  end if;
  if jsonb_array_length(p -> 'items') > 30 then raise exception 'Maksimal 30 baris per nota'; end if;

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
      insert into mutasi_stok (barang_id, tanggal, sumber, nota_id, masuk_kg, sisa_kg, nilai, sisa_nilai, keterangan)
      values (v_b.id, v_tgl_mutasi, 'nota_beli', v_nota.id, v_bersih, v_stok, v_jumlah, v_nilai, p_ket);

    elsif v_jenis = 'jual' then
      if v_bersih > v_b.stok_kg then
        raise exception 'Stok % tidak cukup (sisa % kg)', v_b.nama, replace(v_b.stok_kg::text, '.', ',');
      end if;
      v_hpp_keluar := case when v_bersih = v_b.stok_kg then v_b.nilai_stok
                           else round(v_bersih * v_b.nilai_stok / v_b.stok_kg)::bigint end;
      v_stok := v_b.stok_kg - v_bersih;
      v_nilai := v_b.nilai_stok - v_hpp_keluar;
      update barang set stok_kg = v_stok, nilai_stok = v_nilai, harga_jual = v_harga where id = v_b.id;
      insert into mutasi_stok (barang_id, tanggal, sumber, nota_id, keluar_kg, sisa_kg, nilai, sisa_nilai, keterangan)
      values (v_b.id, v_tgl_mutasi, 'nota_jual', v_nota.id, v_bersih, v_stok, -v_hpp_keluar, v_nilai, p_ket);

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

  -- DP & potongan saldo: tidak boleh minus atau (bersama) melebihi total.
  if v_dp < 0 or v_dp_beli < 0 then raise exception 'DP tidak boleh minus'; end if;
  if v_potong < 0 or v_potong_beli < 0 then raise exception 'Potongan saldo tidak boleh minus'; end if;
  if v_dp > v_tot then
    raise exception '%', case v_jenis when 'beli' then 'DP ke penjual tidak boleh lebih dari total nota'
                                      else 'DP dari pembeli tidak boleh lebih dari total nota' end;
  end if;
  if v_dp_beli > v_tot_beli then raise exception 'DP ke penjual tidak boleh lebih dari total nota beli'; end if;
  if v_potong + v_dp > v_tot then raise exception 'Potongan saldo ditambah DP tidak boleh lebih dari total nota'; end if;
  if v_potong_beli + v_dp_beli > v_tot_beli then
    raise exception 'Potongan saldo ditambah DP ke penjual tidak boleh lebih dari total nota beli';
  end if;
  -- 0015: "Belum lunas" harus menyisakan tagihan
  if v_belum and v_potong + v_dp >= v_tot then
    raise exception 'Belum lunas: uang yang dibayar sekarang harus kurang dari total. Pilih Lunas bila dibayar penuh.';
  end if;
  if v_belum_beli and v_potong_beli + v_dp_beli >= v_tot_beli then
    raise exception 'Belum lunas: uang ke penjual sekarang harus kurang dari total nota beli. Pilih Lunas bila dibayar penuh.';
  end if;

  -- Saldo cukup? (customer dikunci supaya dua nota bersamaan tidak memakai saldo yang sama).
  -- Potongan nota ini sendiri sudah 0 saat diperiksa (nota baru, atau dikosongkan oleh ubah_nota).
  if v_potong > 0 then
    v_cust := case v_jenis when 'beli' then v_nota.penjual_id else v_nota.pembeli_id end;
    v_pihak := case v_jenis when 'beli' then 'penjual' else 'pembeli' end;
    perform 1 from customer where id = v_cust for update;
    if v_potong > public.saldo_tersedia(v_cust, v_pihak) then
      raise exception '%', case v_pihak when 'penjual' then 'Saldo di penjual tidak cukup' else 'Saldo pembeli tidak cukup' end;
    end if;
  end if;
  if v_potong_beli > 0 then
    perform 1 from customer where id = v_nota.penjual_id for update;
    if v_potong_beli > public.saldo_tersedia(v_nota.penjual_id, 'penjual') then
      raise exception 'Saldo di penjual tidak cukup';
    end if;
  end if;

  update nota set total_berat = v_tot_kg, total = v_tot, total_beli = v_tot_beli,
         untung = case v_jenis when 'jual' then v_tot - v_tot_hpp
                               when 'langsung' then v_tot - v_tot_beli else 0 end,
         dp = v_dp, dp_beli = v_dp_beli, potong_saldo = v_potong, potong_saldo_beli = v_potong_beli,
         belum_lunas = v_belum, belum_lunas_beli = v_belum_beli
   where id = v_nota.id;
end $$;

-- ---------------------------------------------------------------- 3) simpan_nota (sama dengan 0015)

create or replace function public.simpan_nota(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_jenis text := p ->> 'jenis';
  v_nota nota%rowtype;
  v_client uuid := nullif(p ->> 'client_id', '')::uuid;
  v_tgl timestamptz := least(now(), coalesce(nullif(p ->> 'tanggal', '')::timestamptz, now()));
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;

  -- 0014: dikirim ulang dari antrean tablet? Kembalikan nota yang sudah ada, jangan buat baru.
  if v_client is not null then
    select * into v_nota from nota where client_id = v_client;
    if found then
      return jsonb_build_object('id', v_nota.id, 'nomor', v_nota.nomor, 'sudah_ada', true);
    end if;
  end if;
  -- 0014: jam tablet dipakai bila nota tertahan < 48 jam; lebih lama → waktu terima server.
  if v_tgl < now() - interval '48 hours' then v_tgl := now(); end if;
  -- 0014: customer baru yang diketik saat sinyal putus dikirim sebagai nama.
  if nullif(p ->> 'penjual_id', '') is null and coalesce(trim(p ->> 'penjual_nama'), '') <> '' then
    p := p || jsonb_build_object('penjual_id', public.cari_atau_buat_customer(p ->> 'penjual_nama'));
  end if;
  if nullif(p ->> 'pembeli_id', '') is null and coalesce(trim(p ->> 'pembeli_nama'), '') <> '' then
    p := p || jsonb_build_object('pembeli_id', public.cari_atau_buat_customer(p ->> 'pembeli_nama'));
  end if;
  if v_jenis is null or v_jenis not in ('beli', 'jual', 'langsung') then raise exception 'Jenis nota tidak dikenal'; end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'Nota belum berisi barang';
  end if;
  if jsonb_array_length(p -> 'items') > 30 then raise exception 'Maksimal 30 baris per nota'; end if;

  insert into nota (nomor, jenis, tanggal, client_id, penjual_id, pembeli_id, pembayaran, catatan, dibuat_oleh)
  values (public.nomor_baru(v_jenis), v_jenis, v_tgl, v_client,
          case when v_jenis in ('beli', 'langsung') then (p ->> 'penjual_id')::bigint end,
          case when v_jenis in ('jual', 'langsung') then (p ->> 'pembeli_id')::bigint end,
          coalesce(p ->> 'pembayaran', 'tunai'), nullif(trim(p ->> 'catatan'), ''), public.email_saya())
  returning * into v_nota;

  perform public.isi_nota(v_nota.id, p, null);

  return jsonb_build_object('id', v_nota.id, 'nomor', v_nota.nomor);
end $$;

-- ---------------------------------------------------------------- 4) boleh diubah?

-- null = boleh diubah; selain itu alasan (kalimat untuk ditampilkan). p_barang: logam yang akan
-- dimasukkan saat diubah (ikut diperiksa supaya urutan buku stok tetap benar).
create function public.cek_ubah_nota(p_id bigint, p_barang bigint[] default '{}') returns text
language plpgsql stable security definer set search_path = public as $$
declare v_nota nota%rowtype; v_batas bigint; v_nama text;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  select * into v_nota from nota where id = p_id;
  if not found then return 'Nota tidak ditemukan.'; end if;
  if v_nota.status <> 'aktif' then return 'Nota sudah dibatalkan.'; end if;
  if date_trunc('month', v_nota.tanggal at time zone 'Asia/Jakarta')
     <> date_trunc('month', now() at time zone 'Asia/Jakarta') then
    return 'Hanya nota bulan ini yang bisa diubah.';
  end if;
  if exists (select 1 from pelunasan where nota_id = p_id) then
    return 'Sudah ada pelunasan untuk nota ini.';
  end if;
  select min(id) into v_batas from mutasi_stok where nota_id = p_id;
  if v_batas is not null then
    select string_agg(x.nama, ', ' order by x.nama) into v_nama
      from (select distinct b.nama
              from mutasi_stok m join barang b on b.id = m.barang_id
             where m.id > v_batas and m.nota_id is distinct from p_id
               and (m.barang_id in (select barang_id from nota_item where nota_id = p_id)
                    or m.barang_id = any (coalesce(p_barang, '{}')))) x;
    if v_nama is not null then
      return 'Stok ' || v_nama || ' sudah berubah lagi sesudah nota ini (nota lain atau audit).';
    end if;
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------- 5) ubah_nota

-- p = isi simpan_nota (tanpa jenis/client_id/tanggal) + nota_id + jumlah_ubah (yang dilihat aplikasi).
create function public.ubah_nota(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id bigint := nullif(p ->> 'nota_id', '')::bigint;
  v_nota nota%rowtype;
  v_barang bigint[];
  v_alasan text;
  r record;
  v_stok numeric; v_nilai bigint;
  v_sebelum jsonb;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  select * into v_nota from nota where id = v_id for update;
  if not found then raise exception 'Nota tidak ditemukan'; end if;
  if nullif(p ->> 'jumlah_ubah', '') is not null and (p ->> 'jumlah_ubah')::int <> v_nota.jumlah_ubah then
    raise exception 'Nota ini baru saja diubah di perangkat lain. Buka lagi notanya lalu ulangi.';
  end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'Nota belum berisi barang';
  end if;

  -- Kunci logam lama & baru dulu supaya tidak ada nota lain yang menyelip di antara pemeriksaan dan perubahan.
  select coalesce(array_agg(distinct (x ->> 'barang_id')::bigint), '{}') into v_barang
    from jsonb_array_elements(p -> 'items') x;
  perform 1 from barang
   where id in (select barang_id from nota_item where nota_id = v_id) or id = any (v_barang)
   order by id for update;
  v_alasan := public.cek_ubah_nota(v_id, v_barang);
  if v_alasan is not null then raise exception '%', v_alasan; end if;

  -- Customer baru yang diketik saat sinyal putus (sama dengan simpan_nota)
  if nullif(p ->> 'penjual_id', '') is null and coalesce(trim(p ->> 'penjual_nama'), '') <> '' then
    p := p || jsonb_build_object('penjual_id', public.cari_atau_buat_customer(p ->> 'penjual_nama'));
  end if;
  if nullif(p ->> 'pembeli_id', '') is null and coalesce(trim(p ->> 'pembeli_nama'), '') <> '' then
    p := p || jsonb_build_object('pembeli_id', public.cari_atau_buat_customer(p ->> 'pembeli_nama'));
  end if;

  -- Simpan isi lama
  select jsonb_build_object(
           'penjual', (select nama from customer where id = v_nota.penjual_id),
           'pembeli', (select nama from customer where id = v_nota.pembeli_id),
           'pembayaran', v_nota.pembayaran, 'catatan', v_nota.catatan,
           'total_berat', v_nota.total_berat, 'total', v_nota.total, 'total_beli', v_nota.total_beli,
           'untung', v_nota.untung, 'dp', v_nota.dp, 'dp_beli', v_nota.dp_beli,
           'potong_saldo', v_nota.potong_saldo, 'potong_saldo_beli', v_nota.potong_saldo_beli,
           'belum_lunas', v_nota.belum_lunas, 'belum_lunas_beli', v_nota.belum_lunas_beli,
           'items', coalesce((
             select jsonb_agg(jsonb_build_object('barang', b.nama, 'kotor_kg', i.kotor_kg, 'potongan_kg', i.potongan_kg,
                      'bersih_kg', i.bersih_kg, 'harga', i.harga, 'harga_beli', i.harga_beli,
                      'jumlah', i.jumlah, 'jumlah_beli', i.jumlah_beli) order by i.urut)
               from nota_item i join barang b on b.id = i.barang_id where i.nota_id = v_id), '[]'::jsonb))
    into v_sebelum;
  insert into nota_ubah (nota_id, ke, diubah_oleh, sebelum)
  values (v_id, v_nota.jumlah_ubah + 1, public.email_saya(), v_sebelum);

  -- Kembalikan stok dari isi lama (seperti batal_nota, sumber 'ubah_nota')
  for r in select i.* from nota_item i where i.nota_id = v_id order by i.urut loop
    if v_nota.jenis = 'beli' then
      select stok_kg, nilai_stok into v_stok, v_nilai from barang where id = r.barang_id for update;
      v_stok := v_stok - r.bersih_kg; v_nilai := v_nilai - r.jumlah;
      update barang set stok_kg = v_stok, nilai_stok = v_nilai,
             hpp = case when v_stok > 0 then round(v_nilai / v_stok, 2) else hpp end where id = r.barang_id;
      insert into mutasi_stok (barang_id, sumber, nota_id, keluar_kg, sisa_kg, nilai, sisa_nilai, keterangan)
      values (r.barang_id, 'ubah_nota', v_id, r.bersih_kg, v_stok, -r.jumlah, v_nilai, 'Ubah ' || v_nota.nomor || ' (isi lama)');
    elsif v_nota.jenis = 'jual' then
      select stok_kg, nilai_stok into v_stok, v_nilai from barang where id = r.barang_id for update;
      v_stok := v_stok + r.bersih_kg; v_nilai := v_nilai + r.hpp_keluar;
      update barang set stok_kg = v_stok, nilai_stok = v_nilai, hpp = round(v_nilai / v_stok, 2) where id = r.barang_id;
      insert into mutasi_stok (barang_id, sumber, nota_id, masuk_kg, sisa_kg, nilai, sisa_nilai, keterangan)
      values (r.barang_id, 'ubah_nota', v_id, r.bersih_kg, v_stok, r.hpp_keluar, v_nilai, 'Ubah ' || v_nota.nomor || ' (isi lama)');
    end if;
  end loop;
  delete from nota_item where nota_id = v_id;

  -- Header baru; pembayaran dikosongkan dulu (saldo nota ini sendiri tidak ikut terhitung terpakai)
  update nota set
         penjual_id = case when v_nota.jenis in ('beli', 'langsung') then nullif(p ->> 'penjual_id', '')::bigint end,
         pembeli_id = case when v_nota.jenis in ('jual', 'langsung') then nullif(p ->> 'pembeli_id', '')::bigint end,
         pembayaran = coalesce(p ->> 'pembayaran', 'tunai'),
         catatan = nullif(trim(p ->> 'catatan'), ''),
         dp = 0, dp_beli = 0, potong_saldo = 0, potong_saldo_beli = 0, belum_lunas = false, belum_lunas_beli = false,
         jumlah_ubah = v_nota.jumlah_ubah + 1, diubah_pada = now(), diubah_oleh = public.email_saya()
   where id = v_id;

  perform public.isi_nota(v_id, p, 'isi baru');

  return jsonb_build_object('id', v_id, 'nomor', v_nota.nomor, 'jumlah_ubah', v_nota.jumlah_ubah + 1);
end $$;

-- ---------------------------------------------------------------- 6) hak akses

revoke execute on function public.isi_nota(bigint, jsonb, text) from public, anon, authenticated;
revoke execute on function public.cek_ubah_nota(bigint, bigint[]) from public, anon;
grant execute on function public.cek_ubah_nota(bigint, bigint[]) to authenticated;
revoke execute on function public.ubah_nota(jsonb) from public, anon;
grant execute on function public.ubah_nota(jsonb) to authenticated;
