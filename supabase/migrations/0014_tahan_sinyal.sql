-- ===== 0014_tahan_sinyal.sql =====
-- Tablet tahan sinyal putus sesaat: nota & audit membawa client_id (UUID dibuat di perangkat
-- saat tombol Simpan ditekan). Pengiriman ulang dari antrean tidak pernah membuat data dobel.
-- simpan_nota = versi 0013 (DP, potong saldo) + client_id, tanggal dari perangkat (< 48 jam),
-- dan customer baru berupa nama. simpan_audit = versi 0002 + client_id.
-- Tanpa client_id semua perilaku sama persis dengan 0013.

alter table public.nota  add column client_id uuid unique;
alter table public.audit add column client_id uuid unique;

-- Customer dari nama (diketik saat offline): cari tanpa beda huruf besar/kecil, buat bila belum ada.
create or replace function public.cari_atau_buat_customer(p_nama text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_nama text := trim(p_nama);
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  if v_nama = '' or length(v_nama) > 80 then raise exception 'Nama customer tidak valid'; end if;
  insert into customer (nama) values (v_nama) on conflict ((lower(trim(nama)))) do nothing;
  select id into v_id from customer where lower(trim(nama)) = lower(v_nama);
  return v_id;
end $$;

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
  v_dp bigint := coalesce(nullif(p ->> 'dp', ''), '0')::bigint;
  v_dp_beli bigint := case when p ->> 'jenis' = 'langsung' then coalesce(nullif(p ->> 'dp_beli', ''), '0')::bigint else 0 end;
  v_potong bigint := coalesce(nullif(p ->> 'potong_saldo', ''), '0')::bigint;
  v_potong_beli bigint := case when p ->> 'jenis' = 'langsung' then coalesce(nullif(p ->> 'potong_saldo_beli', ''), '0')::bigint else 0 end;
  v_cust bigint;
  v_pihak text;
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
  if v_jenis not in ('beli', 'jual', 'langsung') then raise exception 'Jenis nota tidak dikenal'; end if;
  if jsonb_typeof(p -> 'items') <> 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'Nota belum berisi barang';
  end if;
  if jsonb_array_length(p -> 'items') > 30 then raise exception 'Maksimal 30 baris per nota'; end if;

  insert into nota (nomor, jenis, tanggal, client_id, penjual_id, pembeli_id, pembayaran, catatan, dibuat_oleh)
  values (public.nomor_baru(v_jenis), v_jenis, v_tgl, v_client,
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

  -- Saldo cukup? (customer dikunci supaya dua nota bersamaan tidak memakai saldo yang sama)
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
         dp = v_dp, dp_beli = v_dp_beli, potong_saldo = v_potong, potong_saldo_beli = v_potong_beli
   where id = v_nota.id;

  return jsonb_build_object('id', v_nota.id, 'nomor', v_nota.nomor);
end $$;

create or replace function public.simpan_audit(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_item jsonb; v_b barang%rowtype; v_fisik numeric; v_sel numeric; v_nilai_sel bigint;
        v_nilai bigint; v_tkg numeric := 0; v_trp bigint := 0;
  v_client uuid := nullif(p ->> 'client_id', '')::uuid;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  -- 0014: audit yang dikirim ulang dari antrean tidak dicatat dua kali.
  if v_client is not null then
    select id into v_id from audit where client_id = v_client;
    if found then return v_id; end if;
  end if;
  insert into audit (tanggal, client_id, catatan, dibuat_oleh)
  values (coalesce((p ->> 'tanggal')::date, (now() at time zone 'Asia/Jakarta')::date), v_client,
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

-- Izin per fungsi (aturan 0005). Fungsi baru: cabut dari umum, beri ke authenticated.
revoke execute on function public.cari_atau_buat_customer(text) from public, anon;
grant execute on function public.cari_atau_buat_customer(text) to authenticated;
