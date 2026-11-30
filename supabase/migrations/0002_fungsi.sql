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
