-- ===== 0015_hutang_piutang.sql =====
-- Permintaan owner 2026-12-15:
--
-- 1) Form nota memakai tombol Lunas / Belum lunas. "Belum lunas" boleh tanpa uang sama sekali
--    (dihutang penuh). Sampai 0014, DP 0 selalu berarti lunas.
--    nota.belum_lunas      : sisi utama (beli → penjual, jual & langsung → pembeli)
--    nota.belum_lunas_beli : transaksi langsung, sisi penjual
--    true = dipilih "Belum lunas"; kolom dp = uang yang dibayar saat nota (boleh 0).
--    Uang tunai saat nota per sisi (T tagihan, S potong saldo, D dp, B belum lunas):
--      tunai = T bila B salah, S = 0 dan D = 0 (lunas, sama seperti 0012/0013), selain itu D
--    Nota lama (B = false) dan aplikasi lama yang belum mengirim B tidak berubah.
--
-- 2) Hutang / piutang uang TANPA nota (tabel hutang_piutang), owner & admin lewat simpan_hutang_piutang():
--      arah piutang : orang berhutang uang ke usaha (uang akan masuk)
--      arah hutang  : usaha berhutang uang ke orang (uang akan keluar)
--      lewat_kas true  : uangnya berpindah sekarang (piutang: kas keluar/dipinjamkan; hutang: kas masuk/dipinjam)
--      lewat_kas false : hutang lama sebelum dicatat di aplikasi (khusus owner); kas tidak berubah dan
--                        dihitung sebagai posisi pembuka (seperti saldo 'awal' di 0013).
--    Dibayar (boleh dicicil) lewat bayar_hutang_piutang(); pembayaran selalu mengubah kas.
--    Yang salah dihapus owner: pembayaran lewat RLS delete, catatannya lewat hapus_hutang_piutang()
--    (ditolak bila masih ada pembayaran).
--
-- Neraca: Kas + Stok + Piutang nota + Piutang lain + Saldo di penjual
--       = Modal awal + tambah − ambil + Laba + Hutang nota + Hutang lain + Saldo pembeli.

-- ---------------------------------------------------------------- 1) nota belum lunas

alter table public.nota
  add column belum_lunas boolean not null default false,
  add column belum_lunas_beli boolean not null default false,
  -- "Belum lunas" harus benar-benar menyisakan tagihan
  add constraint nota_belum_lunas check (
    (not belum_lunas or potong_saldo + dp < total)
    and (not belum_lunas_beli or potong_saldo_beli + dp_beli < total_beli));

-- Uang tunai yang dibayar saat nota untuk satu sisi (aturan di atas). Menggantikan versi 3 argumen 0013.
create function public.bayar_tunai(p_tagihan bigint, p_potong bigint, p_dp bigint, p_belum boolean) returns bigint
language sql immutable as $$
  select case when not p_belum and p_potong = 0 and p_dp = 0 then p_tagihan else p_dp end
$$;

-- Sama dengan 0013, kini memakai tanda belum lunas. Kolom tetap sama (view turunan tidak berubah).
create or replace view public.sisi_nota with (security_invoker = true) as
select s.*, (s.tagihan - s.potong - s.tunai)::bigint as sisa_awal
from (
  select n.id as nota_id, n.jenis, n.tanggal, 'pembeli'::text as pihak, n.pembeli_id as customer_id,
         n.total as tagihan, n.potong_saldo as potong, n.dp,
         public.bayar_tunai(n.total, n.potong_saldo, n.dp, n.belum_lunas) as tunai
    from public.nota n
   where n.status = 'aktif' and n.jenis in ('jual', 'langsung')
  union all
  select n.id, n.jenis, n.tanggal, 'penjual', n.penjual_id, t.tagihan, t.potong, t.dp,
         public.bayar_tunai(t.tagihan, t.potong, t.dp, t.belum)
    from public.nota n
   cross join lateral (select
       case n.jenis when 'langsung' then n.total_beli else n.total end as tagihan,
       case n.jenis when 'langsung' then n.potong_saldo_beli else n.potong_saldo end as potong,
       case n.jenis when 'langsung' then n.dp_beli else n.dp end as dp,
       case n.jenis when 'langsung' then n.belum_lunas_beli else n.belum_lunas end as belum) t
   where n.status = 'aktif' and n.jenis in ('beli', 'langsung')
) s;

-- simpan_nota = versi 0014 + belum_lunas / belum_lunas_beli.
-- p tambahan: belum_lunas? (bawaan false), belum_lunas_beli? (langsung, bawaan false).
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
  v_belum boolean := coalesce(nullif(p ->> 'belum_lunas', '')::boolean, false);
  v_belum_beli boolean := case when p ->> 'jenis' = 'langsung'
                               then coalesce(nullif(p ->> 'belum_lunas_beli', '')::boolean, false) else false end;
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
  -- 0015: "Belum lunas" harus menyisakan tagihan
  if v_belum and v_potong + v_dp >= v_tot then
    raise exception 'Belum lunas: uang yang dibayar sekarang harus kurang dari total. Pilih Lunas bila dibayar penuh.';
  end if;
  if v_belum_beli and v_potong_beli + v_dp_beli >= v_tot_beli then
    raise exception 'Belum lunas: uang ke penjual sekarang harus kurang dari total nota beli. Pilih Lunas bila dibayar penuh.';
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
         dp = v_dp, dp_beli = v_dp_beli, potong_saldo = v_potong, potong_saldo_beli = v_potong_beli,
         belum_lunas = v_belum, belum_lunas_beli = v_belum_beli
   where id = v_nota.id;

  return jsonb_build_object('id', v_nota.id, 'nomor', v_nota.nomor);
end $$;

-- simpan_pelunasan = versi 0013, kini memakai tanda belum lunas.
create or replace function public.simpan_pelunasan(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_nota nota%rowtype;
  v_pihak text := p ->> 'pihak';
  v_jumlah bigint := nullif(p ->> 'jumlah', '')::bigint;
  v_dari_saldo boolean := coalesce((p ->> 'dari_saldo')::boolean, false);
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_tanggal date := coalesce(nullif(p ->> 'tanggal', '')::date, (now() at time zone 'Asia/Jakarta')::date);
  v_tagihan bigint;
  v_potong bigint;
  v_dp bigint;
  v_belum boolean;
  v_cust bigint;
  v_sisa bigint;
  v_id bigint;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  select * into v_nota from nota where id = (p ->> 'nota_id')::bigint for update;
  if not found then raise exception 'Nota tidak ditemukan'; end if;
  if v_nota.status <> 'aktif' then raise exception 'Nota sudah dibatalkan'; end if;

  if v_pihak = 'pembeli' and v_nota.jenis in ('jual', 'langsung') then
    v_tagihan := v_nota.total; v_potong := v_nota.potong_saldo; v_dp := v_nota.dp;
    v_belum := v_nota.belum_lunas; v_cust := v_nota.pembeli_id;
  elsif v_pihak = 'penjual' and v_nota.jenis = 'beli' then
    v_tagihan := v_nota.total; v_potong := v_nota.potong_saldo; v_dp := v_nota.dp;
    v_belum := v_nota.belum_lunas; v_cust := v_nota.penjual_id;
  elsif v_pihak = 'penjual' and v_nota.jenis = 'langsung' then
    v_tagihan := v_nota.total_beli; v_potong := v_nota.potong_saldo_beli; v_dp := v_nota.dp_beli;
    v_belum := v_nota.belum_lunas_beli; v_cust := v_nota.penjual_id;
  else
    raise exception 'Pihak pelunasan tidak cocok dengan jenis nota';
  end if;

  v_sisa := v_tagihan - v_potong - public.bayar_tunai(v_tagihan, v_potong, v_dp, v_belum)
    - coalesce((select sum(jumlah) from pelunasan where nota_id = v_nota.id and pihak = v_pihak), 0);
  if v_sisa <= 0 then raise exception 'Nota ini sudah lunas'; end if;
  if v_jumlah is null or v_jumlah <= 0 then raise exception 'Jumlah pelunasan harus lebih dari 0'; end if;
  if v_jumlah > v_sisa then raise exception 'Jumlah pelunasan tidak boleh lebih dari sisa'; end if;
  if v_tanggal > v_hari_ini then raise exception 'Tanggal pelunasan tidak boleh lewat hari ini'; end if;
  if v_tanggal < (v_nota.tanggal at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal pelunasan tidak boleh sebelum tanggal nota';
  end if;
  if v_dari_saldo then
    perform 1 from customer where id = v_cust for update;
    if v_jumlah > public.saldo_tersedia(v_cust, v_pihak) then
      raise exception '%', case v_pihak when 'penjual' then 'Saldo di penjual tidak cukup' else 'Saldo pembeli tidak cukup' end;
    end if;
  end if;

  insert into pelunasan (nota_id, pihak, tanggal, jumlah, keterangan, dibuat_oleh, dari_saldo)
  values (v_nota.id, v_pihak, v_tanggal, v_jumlah, nullif(trim(p ->> 'keterangan'), ''), public.email_saya(), v_dari_saldo)
  returning id into v_id;
  return v_id;
end $$;

-- Versi 3 argumen tidak dipakai lagi (sisi_nota & simpan_pelunasan sudah memakai versi 4 argumen).
drop function public.bayar_tunai(bigint, bigint, bigint);

-- ---------------------------------------------------------------- 2) hutang / piutang tanpa nota

create table public.hutang_piutang (
  id bigint generated always as identity primary key,
  customer_id bigint not null references public.customer (id),
  -- piutang: orang berhutang ke usaha · hutang: usaha berhutang ke orang
  arah text not null check (arah in ('piutang', 'hutang')),
  tanggal date not null,
  jumlah bigint not null check (jumlah > 0),
  -- true: uang berpindah saat dicatat (kas berubah) · false: hutang lama (kas tidak berubah)
  lewat_kas boolean not null default true,
  keterangan text check (length(keterangan) <= 200),
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now()
);
create index hutang_piutang_customer on public.hutang_piutang (customer_id);

create table public.bayar_hutang_piutang (
  id bigint generated always as identity primary key,
  hutang_piutang_id bigint not null references public.hutang_piutang (id),
  tanggal date not null default ((now() at time zone 'Asia/Jakarta')::date),
  jumlah bigint not null check (jumlah > 0),
  keterangan text check (length(keterangan) <= 200),
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now()
);
create index bayar_hutang_piutang_induk on public.bayar_hutang_piutang (hutang_piutang_id);

alter table public.hutang_piutang enable row level security;
alter table public.bayar_hutang_piutang enable row level security;
create policy staff_baca  on public.hutang_piutang for select to authenticated using (public.is_staff());
create policy staff_baca  on public.bayar_hutang_piutang for select to authenticated using (public.is_staff());
create policy owner_hapus on public.bayar_hutang_piutang for delete to authenticated using (public.is_owner());
-- Tambah hanya lewat simpan_hutang_piutang / bayar_hutang_piutang (memeriksa sisa & peran).
-- Tidak bisa diubah; yang salah dihapus owner.
revoke all on public.hutang_piutang, public.bayar_hutang_piutang from anon, authenticated;
grant select on public.hutang_piutang to authenticated;
grant select, delete on public.bayar_hutang_piutang to authenticated;

-- Sisa tiap catatan hutang/piutang (termasuk yang sudah lunas, sisa = 0).
create view public.sisa_hutang_piutang with (security_invoker = true) as
select h.id, h.customer_id, c.nama as customer_nama, h.arah, h.tanggal, h.jumlah, h.lewat_kas,
       h.keterangan, h.dibuat_oleh, h.dibuat_pada,
       coalesce(b.jumlah, 0)::bigint as dibayar,
       (h.jumlah - coalesce(b.jumlah, 0))::bigint as sisa
  from public.hutang_piutang h
  join public.customer c on c.id = h.customer_id
  left join (select hutang_piutang_id, sum(jumlah) as jumlah from public.bayar_hutang_piutang group by 1) b
    on b.hutang_piutang_id = h.id;

revoke all on public.sisa_hutang_piutang from anon, authenticated;
grant select on public.sisa_hutang_piutang to authenticated;

-- Catat hutang/piutang (owner & admin; hutang lama khusus owner).
-- p = { customer_id, arah: 'piutang' | 'hutang', jumlah, tanggal? (YYYY-MM-DD, bawaan hari ini),
--       lewat_kas? (bawaan true), keterangan? }
create function public.simpan_hutang_piutang(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_customer bigint := nullif(p ->> 'customer_id', '')::bigint;
  v_arah text := p ->> 'arah';
  v_jumlah bigint := nullif(p ->> 'jumlah', '')::bigint;
  v_kas boolean := coalesce(nullif(p ->> 'lewat_kas', '')::boolean, true);
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_tanggal date := coalesce(nullif(p ->> 'tanggal', '')::date, (now() at time zone 'Asia/Jakarta')::date);
  v_mulai date;
  v_id bigint;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  if v_arah is null or v_arah not in ('piutang', 'hutang') then raise exception 'Jenis hutang/piutang tidak dikenal'; end if;
  if not v_kas and not public.is_owner() then raise exception 'Hutang lama hanya bisa dicatat owner'; end if;
  perform 1 from customer where id = v_customer;
  if not found then raise exception 'Customer tidak ditemukan'; end if;
  if v_jumlah is null or v_jumlah <= 0 then raise exception 'Jumlah harus lebih dari 0'; end if;
  if v_tanggal > v_hari_ini then raise exception 'Tanggal tidak boleh lewat hari ini'; end if;
  if v_kas then
    select tanggal_mulai into v_mulai from pengaturan where id = 1;
    if v_tanggal < v_mulai then
      raise exception 'Tanggal sebelum mulai pembukuan: catat sebagai hutang lama';
    end if;
  end if;

  insert into hutang_piutang (customer_id, arah, tanggal, jumlah, lewat_kas, keterangan, dibuat_oleh)
  values (v_customer, v_arah, v_tanggal, v_jumlah, v_kas, nullif(trim(p ->> 'keterangan'), ''), public.email_saya())
  returning id into v_id;
  return v_id;
end $$;

-- Catat pembayaran hutang/piutang (owner & admin), boleh dicicil. Kas selalu berubah.
-- p = { hutang_piutang_id, jumlah, tanggal? (YYYY-MM-DD, bawaan hari ini), keterangan? }
create function public.bayar_hutang_piutang(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_h hutang_piutang%rowtype;
  v_jumlah bigint := nullif(p ->> 'jumlah', '')::bigint;
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_tanggal date := coalesce(nullif(p ->> 'tanggal', '')::date, (now() at time zone 'Asia/Jakarta')::date);
  v_sisa bigint;
  v_id bigint;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  select * into v_h from hutang_piutang where id = nullif(p ->> 'hutang_piutang_id', '')::bigint for update;
  if not found then raise exception 'Catatan hutang/piutang tidak ditemukan'; end if;
  v_sisa := v_h.jumlah - coalesce((select sum(jumlah) from bayar_hutang_piutang where hutang_piutang_id = v_h.id), 0);
  if v_sisa <= 0 then raise exception 'Sudah lunas'; end if;
  if v_jumlah is null or v_jumlah <= 0 then raise exception 'Jumlah pembayaran harus lebih dari 0'; end if;
  if v_jumlah > v_sisa then raise exception 'Jumlah pembayaran tidak boleh lebih dari sisa'; end if;
  if v_tanggal > v_hari_ini then raise exception 'Tanggal pembayaran tidak boleh lewat hari ini'; end if;
  if v_tanggal < v_h.tanggal then raise exception 'Tanggal pembayaran tidak boleh sebelum tanggal catatan'; end if;

  insert into bayar_hutang_piutang (hutang_piutang_id, tanggal, jumlah, keterangan, dibuat_oleh)
  values (v_h.id, v_tanggal, v_jumlah, nullif(trim(p ->> 'keterangan'), ''), public.email_saya())
  returning id into v_id;
  return v_id;
end $$;

-- Hapus catatan hutang/piutang yang salah (owner). Pembayarannya harus dihapus dulu.
create function public.hapus_hutang_piutang(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Hanya owner yang bisa menghapus catatan hutang/piutang'; end if;
  perform 1 from hutang_piutang where id = p_id for update;
  if not found then raise exception 'Catatan hutang/piutang tidak ditemukan'; end if;
  if exists (select 1 from bayar_hutang_piutang where hutang_piutang_id = p_id) then
    raise exception 'Catatan ini sudah ada pembayarannya. Hapus pembayarannya dulu.';
  end if;
  delete from hutang_piutang where id = p_id;
end $$;

-- ---------------------------------------------------------------- 3) ringkasan bulan

-- Sama dengan 0013, ditambah hutang/piutang tanpa nota:
-- kas ikut uang yang dipinjamkan/dipinjam (lewat_kas) dan pembayarannya; neraca memuat
-- piutang lain (harta) dan hutang lain (kewajiban). Hutang lama = posisi pembuka. Kunci lama tetap ada.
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

  with s as (select * from sisi_nota),
  n as (select * from nota where status = 'aktif'),
  -- pelunasan dari nota aktif saja
  pl as (
    select p.tanggal, p.pihak, p.jumlah, p.dari_saldo
    from pelunasan p join nota x on x.id = p.nota_id where x.status = 'aktif'
  ),
  hp as (select * from hutang_piutang),
  bhp as (
    select b.tanggal, b.jumlah, h.arah
    from bayar_hutang_piutang b join hutang_piutang h on h.id = b.hutang_piutang_id
  ),
  -- arus kas bertanggal (date): pelunasan tunai, saldo customer, kas lain, hutang/piutang tanpa nota
  kas_hari as (
    select tanggal, case pihak when 'pembeli' then jumlah else -jumlah end as arus from pl where not dari_saldo
    union all
    select tanggal, case when (pihak = 'pembeli') = (jenis = 'setor') then jumlah else -jumlah end
      from saldo where jenis <> 'awal'
    union all
    select tanggal, case jenis when 'tambah_modal' then jumlah else -jumlah end from kas_lain
    union all
    select tanggal, case arah when 'hutang' then jumlah else -jumlah end from hp where lewat_kas
    union all
    select tanggal, case arah when 'piutang' then jumlah else -jumlah end from bhp
  ),
  kas_sebelum as (
    select coalesce(v_kas_awal_usaha, 0)
      + coalesce((select sum(case pihak when 'pembeli' then tunai else -tunai end) from s where tanggal < t0), 0)
      + coalesce((select sum(arus) from kas_hari where tanggal < d0), 0) as kas
  ),
  -- posisi di awal & akhir bulan: sisa belum lunas, saldo customer, hutang/piutang tanpa nota
  posisi as (
    select
      coalesce((select sum(sisa_awal) from s where pihak = 'pembeli' and tanggal < t0), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'pembeli' and tanggal < d0), 0) as piutang_awal,
      coalesce((select sum(sisa_awal) from s where pihak = 'pembeli' and tanggal < t1), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'pembeli' and tanggal < d1), 0) as piutang_akhir,
      coalesce((select sum(sisa_awal) from s where pihak = 'penjual' and tanggal < t0), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'penjual' and tanggal < d0), 0) as hutang_awal,
      coalesce((select sum(sisa_awal) from s where pihak = 'penjual' and tanggal < t1), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'penjual' and tanggal < d1), 0) as hutang_akhir,
      coalesce((select sum(case jenis when 'kembali' then -jumlah else jumlah end) from saldo
                 where pihak = 'pembeli' and (jenis = 'awal' or tanggal < d0)), 0)
        - coalesce((select sum(potong) from s where pihak = 'pembeli' and tanggal < t0), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'pembeli' and dari_saldo and tanggal < d0), 0) as saldo_pembeli_awal,
      coalesce((select sum(case jenis when 'kembali' then -jumlah else jumlah end) from saldo
                 where pihak = 'pembeli' and (jenis = 'awal' or tanggal < d1)), 0)
        - coalesce((select sum(potong) from s where pihak = 'pembeli' and tanggal < t1), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'pembeli' and dari_saldo and tanggal < d1), 0) as saldo_pembeli_akhir,
      coalesce((select sum(case jenis when 'kembali' then -jumlah else jumlah end) from saldo
                 where pihak = 'penjual' and (jenis = 'awal' or tanggal < d0)), 0)
        - coalesce((select sum(potong) from s where pihak = 'penjual' and tanggal < t0), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'penjual' and dari_saldo and tanggal < d0), 0) as saldo_penjual_awal,
      coalesce((select sum(case jenis when 'kembali' then -jumlah else jumlah end) from saldo
                 where pihak = 'penjual' and (jenis = 'awal' or tanggal < d1)), 0)
        - coalesce((select sum(potong) from s where pihak = 'penjual' and tanggal < t1), 0)
        - coalesce((select sum(jumlah) from pl where pihak = 'penjual' and dari_saldo and tanggal < d1), 0) as saldo_penjual_akhir,
      coalesce((select sum(jumlah) from hp where arah = 'piutang' and (not lewat_kas or tanggal < d0)), 0)
        - coalesce((select sum(jumlah) from bhp where arah = 'piutang' and tanggal < d0), 0) as piutang_lain_awal,
      coalesce((select sum(jumlah) from hp where arah = 'piutang' and (not lewat_kas or tanggal < d1)), 0)
        - coalesce((select sum(jumlah) from bhp where arah = 'piutang' and tanggal < d1), 0) as piutang_lain_akhir,
      coalesce((select sum(jumlah) from hp where arah = 'hutang' and (not lewat_kas or tanggal < d0)), 0)
        - coalesce((select sum(jumlah) from bhp where arah = 'hutang' and tanggal < d0), 0) as hutang_lain_awal,
      coalesce((select sum(jumlah) from hp where arah = 'hutang' and (not lewat_kas or tanggal < d1)), 0)
        - coalesce((select sum(jumlah) from bhp where arah = 'hutang' and tanggal < d1), 0) as hutang_lain_akhir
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
  uang as (
    select
      coalesce(sum(tunai) filter (where jenis = 'jual'), 0) as uang_jual,
      coalesce(sum(tunai) filter (where jenis = 'beli'), 0) as uang_beli,
      coalesce(sum(case pihak when 'pembeli' then tunai else -tunai end) filter (where jenis = 'langsung'), 0) as uang_langsung
    from s where tanggal >= t0 and tanggal < t1
  ),
  plb as (
    select coalesce(sum(jumlah) filter (where pihak = 'pembeli' and not dari_saldo), 0) as masuk,
           coalesce(sum(jumlah) filter (where pihak = 'penjual' and not dari_saldo), 0) as keluar,
           coalesce(sum(jumlah) filter (where pihak = 'pembeli' and dari_saldo), 0) as saldo_masuk,
           coalesce(sum(jumlah) filter (where pihak = 'penjual' and dari_saldo), 0) as saldo_keluar
    from pl where tanggal >= d0 and tanggal < d1
  ),
  slb as (
    select coalesce(sum(jumlah) filter (where pihak = 'pembeli' and jenis = 'setor'), 0) as pembeli_masuk,
           coalesce(sum(jumlah) filter (where pihak = 'pembeli' and jenis = 'kembali'), 0) as pembeli_kembali,
           coalesce(sum(jumlah) filter (where pihak = 'penjual' and jenis = 'setor'), 0) as penjual_keluar,
           coalesce(sum(jumlah) filter (where pihak = 'penjual' and jenis = 'kembali'), 0) as penjual_kembali
    from saldo where tanggal >= d0 and tanggal < d1 and jenis <> 'awal'
  ),
  hpb as (
    select coalesce(sum(jumlah) filter (where arah = 'piutang'), 0) as piutang_keluar,
           coalesce(sum(jumlah) filter (where arah = 'hutang'), 0) as hutang_masuk
    from hp where lewat_kas and tanggal >= d0 and tanggal < d1
  ),
  bhpb as (
    select coalesce(sum(jumlah) filter (where arah = 'piutang'), 0) as bayar_piutang,
           coalesce(sum(jumlah) filter (where arah = 'hutang'), 0) as bayar_hutang
    from bhp where tanggal >= d0 and tanggal < d1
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
    'laba', h.laba,
    'kas_awal', k.kas,
    'uang_jual', u.uang_jual, 'uang_beli', u.uang_beli, 'uang_langsung', u.uang_langsung,
    'pelunasan_masuk', plb.masuk, 'pelunasan_keluar', plb.keluar,
    'pelunasan_saldo_masuk', plb.saldo_masuk, 'pelunasan_saldo_keluar', plb.saldo_keluar,
    'saldo_pembeli_masuk', sl.pembeli_masuk, 'saldo_pembeli_kembali', sl.pembeli_kembali,
    'saldo_penjual_keluar', sl.penjual_keluar, 'saldo_penjual_kembali', sl.penjual_kembali,
    'piutang_lain_keluar', hb.piutang_keluar, 'hutang_lain_masuk', hb.hutang_masuk,
    'bayar_piutang_lain', bb.bayar_piutang, 'bayar_hutang_lain', bb.bayar_hutang,
    'tambah_modal', l.tambah, 'ambil_uang', l.ambil,
    'kas_akhir', h.kas_akhir,
    'nilai_stok_awal', st.awal, 'nilai_stok_akhir', st.akhir,
    'piutang_awal', ps.piutang_awal, 'piutang_akhir', ps.piutang_akhir,
    'hutang_awal', ps.hutang_awal, 'hutang_akhir', ps.hutang_akhir,
    'saldo_pembeli_awal', ps.saldo_pembeli_awal, 'saldo_pembeli_akhir', ps.saldo_pembeli_akhir,
    'saldo_penjual_awal', ps.saldo_penjual_awal, 'saldo_penjual_akhir', ps.saldo_penjual_akhir,
    'piutang_lain_awal', ps.piutang_lain_awal, 'piutang_lain_akhir', ps.piutang_lain_akhir,
    'hutang_lain_awal', ps.hutang_lain_awal, 'hutang_lain_akhir', ps.hutang_lain_akhir,
    'modal_awal', h.modal_awal,
    'total_harta', h.kas_akhir + st.akhir + ps.piutang_akhir + ps.saldo_penjual_akhir + ps.piutang_lain_akhir,
    'total_modal_laba', h.modal_awal + l.tambah - l.ambil + h.laba + ps.hutang_akhir + ps.saldo_pembeli_akhir
                        + ps.hutang_lain_akhir
  ) into r
  from bulan b, uang u, plb, slb sl, hpb hb, bhpb bb, aud, lain l, stok st, kas_sebelum k, posisi ps,
       lateral (select
         k.kas + u.uang_jual - u.uang_beli + u.uang_langsung + plb.masuk - plb.keluar
           + sl.pembeli_masuk - sl.pembeli_kembali - sl.penjual_keluar + sl.penjual_kembali
           + hb.hutang_masuk - hb.piutang_keluar + bb.bayar_piutang - bb.bayar_hutang
           + l.tambah - l.ambil as kas_akhir,
         k.kas + st.awal + ps.piutang_awal + ps.saldo_penjual_awal + ps.piutang_lain_awal
           - ps.hutang_awal - ps.saldo_pembeli_awal - ps.hutang_lain_awal as modal_awal,
         b.untung_penjualan + b.untung_langsung + aud.rp as laba) h;

  return r || jsonb_build_object('seimbang', (r ->> 'total_harta')::bigint = (r ->> 'total_modal_laba')::bigint);
end $$;

-- Izin fungsi baru (pola 0003/0005/0012/0013): cabut dari umum, beri ke authenticated.
revoke execute on function public.bayar_tunai(bigint, bigint, bigint, boolean) from public, anon;
grant execute on function public.bayar_tunai(bigint, bigint, bigint, boolean) to authenticated;
revoke execute on function public.simpan_hutang_piutang(jsonb) from public, anon;
grant execute on function public.simpan_hutang_piutang(jsonb) to authenticated;
revoke execute on function public.bayar_hutang_piutang(jsonb) from public, anon;
grant execute on function public.bayar_hutang_piutang(jsonb) to authenticated;
revoke execute on function public.hapus_hutang_piutang(bigint) from public, anon;
grant execute on function public.hapus_hutang_piutang(bigint) to authenticated;
