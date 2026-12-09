-- ===== 0013_saldo_customer.sql =====
-- Permintaan owner 2026-12-09: saldo customer yang dicatat TANPA nota, lalu dipakai memotong nota.
--
--   saldo pembeli          = uang pembeli yang dititipkan di usaha (dipakai memotong nota jual)
--   saldo saya di penjual  = uang usaha yang sudah diberikan ke penjual (dipakai memotong nota beli)
--
-- - Catatan saldo (tabel saldo), owner & admin lewat simpan_saldo():
--     setor   : pembeli menitip uang (kas +) / usaha memberi uang ke penjual (kas −)
--     kembali : saldo dikembalikan (arah kas sebaliknya), tidak boleh lebih dari saldo
--     awal    : saldo lama sebelum mulai pakai aplikasi (khusus owner; kas tidak berubah,
--               uangnya sudah termasuk kas awal / sudah keluar sebelum pembukuan)
--   Yang salah dihapus owner lewat hapus_saldo() (ditolak bila saldonya sudah terpakai).
-- - Nota: potong_saldo (jual/beli/langsung sisi pembeli) & potong_saldo_beli (langsung sisi penjual).
--   Dipilih manual saat menulis nota, tidak boleh lebih dari saldo.
--   Di nota cetak tampil sebagai DP (ditangani aplikasi).
-- - Pembayaran per sisi nota (T = tagihan, S = potong saldo, D = kolom dp):
--     uang tunai saat nota = T bila S = 0 dan D = 0 (lunas, sama seperti 0012), selain itu D
--     sisa belum lunas     = T − S − uang tunai
--   Jadi tanpa saldo semuanya sama dengan 0012; dengan saldo, D = uang yang dibayar saat nota.
-- - Pelunasan sisa boleh dari saldo (pelunasan.dari_saldo): kas tidak berubah, saldo berkurang.
-- - Nota yang dibatalkan: potongan saldo & pelunasannya kembali (tidak dihitung).
--
-- Neraca: Kas + Stok + Piutang + Saldo di penjual = Modal awal + tambah − ambil + Laba + Hutang + Saldo pembeli.

create table public.saldo (
  id bigint generated always as identity primary key,
  customer_id bigint not null references public.customer (id),
  pihak text not null check (pihak in ('pembeli', 'penjual')),
  jenis text not null check (jenis in ('setor', 'kembali', 'awal')),
  tanggal date not null,
  jumlah bigint not null check (jumlah > 0),
  keterangan text check (length(keterangan) <= 200),
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now()
);
create index saldo_customer_pihak on public.saldo (customer_id, pihak);

alter table public.saldo enable row level security;
create policy staff_baca on public.saldo for select to authenticated using (public.is_staff());
-- Tambah hanya lewat simpan_saldo, hapus hanya lewat hapus_saldo (keduanya memeriksa saldo).
revoke all on public.saldo from anon, authenticated;
grant select on public.saldo to authenticated;

alter table public.nota
  add column potong_saldo bigint not null default 0,
  add column potong_saldo_beli bigint not null default 0,
  add constraint nota_potong_saldo check (
    potong_saldo >= 0 and potong_saldo_beli >= 0
    and potong_saldo + dp <= total and potong_saldo_beli + dp_beli <= total_beli);

alter table public.pelunasan add column dari_saldo boolean not null default false;

-- Uang tunai yang dibayar saat nota untuk satu sisi (lihat aturan di atas).
create function public.bayar_tunai(p_tagihan bigint, p_potong bigint, p_dp bigint) returns bigint
language sql immutable as $$ select case when p_potong = 0 and p_dp = 0 then p_tagihan else p_dp end $$;

-- Satu baris per sisi nota AKTIF: pembeli (jual, langsung) dan penjual (beli, langsung).
create view public.sisi_nota with (security_invoker = true) as
select s.*, (s.tagihan - s.potong - s.tunai)::bigint as sisa_awal
from (
  select n.id as nota_id, n.jenis, n.tanggal, 'pembeli'::text as pihak, n.pembeli_id as customer_id,
         n.total as tagihan, n.potong_saldo as potong, n.dp,
         public.bayar_tunai(n.total, n.potong_saldo, n.dp) as tunai
    from public.nota n
   where n.status = 'aktif' and n.jenis in ('jual', 'langsung')
  union all
  select n.id, n.jenis, n.tanggal, 'penjual', n.penjual_id, t.tagihan, t.potong, t.dp,
         public.bayar_tunai(t.tagihan, t.potong, t.dp)
    from public.nota n
   cross join lateral (select
       case n.jenis when 'langsung' then n.total_beli else n.total end as tagihan,
       case n.jenis when 'langsung' then n.potong_saldo_beli else n.potong_saldo end as potong,
       case n.jenis when 'langsung' then n.dp_beli else n.dp end as dp) t
   where n.status = 'aktif' and n.jenis in ('beli', 'langsung')
) s;

-- Sisa belum lunas per nota per pihak (menggantikan 0012; kini ikut menghitung potongan saldo).
drop view public.sisa_nota;
create view public.sisa_nota with (security_invoker = true) as
with lunas as (
  select p.nota_id, p.pihak, sum(p.jumlah)::bigint as jumlah from public.pelunasan p group by 1, 2
)
select s.nota_id, n.nomor, s.jenis, s.tanggal, s.pihak, s.customer_id, c.nama as customer_nama,
       s.tagihan, s.potong as potong_saldo, s.tunai as dp,
       coalesce(l.jumlah, 0)::bigint as dilunasi,
       (s.sisa_awal - coalesce(l.jumlah, 0))::bigint as sisa
  from public.sisi_nota s
  join public.nota n on n.id = s.nota_id
  left join public.customer c on c.id = s.customer_id
  left join lunas l on l.nota_id = s.nota_id and l.pihak = s.pihak
 where s.sisa_awal > 0;

-- Riwayat saldo per customer & pihak: catatan saldo, potongan nota, pelunasan dari saldo.
-- perubahan: + menambah saldo, − mengurangi saldo.
create view public.riwayat_saldo with (security_invoker = true) as
select s.customer_id, s.pihak, s.jenis as sumber, s.id as saldo_id, null::bigint as nota_id, null::text as nomor,
       s.tanggal, s.dibuat_pada as waktu, s.jumlah,
       (case s.jenis when 'kembali' then -s.jumlah else s.jumlah end)::bigint as perubahan,
       s.keterangan, s.dibuat_oleh
  from public.saldo s
union all
select x.customer_id, x.pihak, 'nota', null, x.nota_id, n.nomor,
       (x.tanggal at time zone 'Asia/Jakarta')::date, x.tanggal, x.potong, -x.potong, null, n.dibuat_oleh
  from public.sisi_nota x join public.nota n on n.id = x.nota_id
 where x.potong > 0
union all
select x.customer_id, p.pihak, 'pelunasan', null, p.nota_id, n.nomor,
       p.tanggal, p.dibuat_pada, p.jumlah, -p.jumlah, p.keterangan, p.dibuat_oleh
  from public.pelunasan p
  join public.sisi_nota x on x.nota_id = p.nota_id and x.pihak = p.pihak
  join public.nota n on n.id = p.nota_id
 where p.dari_saldo;

-- Saldo sekarang per customer & pihak.
create view public.saldo_customer with (security_invoker = true) as
select r.customer_id, c.nama as customer_nama, r.pihak,
       coalesce(sum(r.jumlah) filter (where r.sumber in ('setor', 'awal')), 0)::bigint as masuk,
       coalesce(sum(r.jumlah) filter (where r.sumber = 'kembali'), 0)::bigint as kembali,
       coalesce(sum(r.jumlah) filter (where r.sumber in ('nota', 'pelunasan')), 0)::bigint as dipakai,
       sum(r.perubahan)::bigint as saldo,
       max(r.waktu) as terakhir
  from public.riwayat_saldo r
  join public.customer c on c.id = r.customer_id
 group by r.customer_id, c.nama, r.pihak;

revoke all on public.sisi_nota, public.sisa_nota, public.riwayat_saldo, public.saldo_customer from anon, authenticated;
grant select on public.sisi_nota, public.sisa_nota, public.riwayat_saldo, public.saldo_customer to authenticated;

-- Saldo tersedia (dipakai fungsi lain; pemanggil wajib mengunci baris customer dulu).
create function public.saldo_tersedia(p_customer bigint, p_pihak text) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(sum(perubahan), 0)::bigint from riwayat_saldo where customer_id = p_customer and pihak = p_pihak
$$;

-- Catat saldo (owner & admin; jenis 'awal' khusus owner).
-- p = { customer_id, pihak: 'pembeli' | 'penjual', jenis: 'setor' | 'kembali' | 'awal', jumlah,
--       tanggal? (YYYY-MM-DD, bawaan hari ini; 'awal' selalu tanggal mulai pembukuan), keterangan? }
create function public.simpan_saldo(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_customer bigint := nullif(p ->> 'customer_id', '')::bigint;
  v_pihak text := p ->> 'pihak';
  v_jenis text := p ->> 'jenis';
  v_jumlah bigint := nullif(p ->> 'jumlah', '')::bigint;
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_mulai date;
  v_tanggal date;
  v_id bigint;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  if v_pihak is null or v_pihak not in ('pembeli', 'penjual') then raise exception 'Pihak saldo tidak dikenal'; end if;
  if v_jenis is null or v_jenis not in ('setor', 'kembali', 'awal') then raise exception 'Jenis saldo tidak dikenal'; end if;
  if v_jenis = 'awal' and not public.is_owner() then raise exception 'Saldo lama hanya bisa diisi owner'; end if;
  perform 1 from customer where id = v_customer for update;
  if not found then raise exception 'Customer tidak ditemukan'; end if;
  if v_jumlah is null or v_jumlah <= 0 then raise exception 'Jumlah saldo harus lebih dari 0'; end if;

  select tanggal_mulai into v_mulai from pengaturan where id = 1;
  if v_jenis = 'awal' then
    v_tanggal := v_mulai;
  else
    v_tanggal := coalesce(nullif(p ->> 'tanggal', '')::date, v_hari_ini);
    if v_tanggal > v_hari_ini then raise exception 'Tanggal tidak boleh lewat hari ini'; end if;
    if v_tanggal < v_mulai then raise exception 'Tanggal tidak boleh sebelum tanggal mulai pembukuan'; end if;
  end if;
  if v_jenis = 'kembali' and v_jumlah > public.saldo_tersedia(v_customer, v_pihak) then
    raise exception 'Jumlah dikembalikan tidak boleh lebih dari saldo';
  end if;

  insert into saldo (customer_id, pihak, jenis, tanggal, jumlah, keterangan, dibuat_oleh)
  values (v_customer, v_pihak, v_jenis, v_tanggal, v_jumlah, nullif(trim(p ->> 'keterangan'), ''), public.email_saya())
  returning id into v_id;
  return v_id;
end $$;

-- Hapus catatan saldo yang salah (owner). Setoran yang sudah terpakai tidak bisa dihapus.
create function public.hapus_saldo(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v saldo%rowtype;
begin
  if not public.is_owner() then raise exception 'Hanya owner yang bisa menghapus saldo'; end if;
  perform 1 from customer where id = (select customer_id from saldo where id = p_id) for update;
  select * into v from saldo where id = p_id;
  if not found then raise exception 'Catatan saldo tidak ditemukan'; end if;
  if v.jenis in ('setor', 'awal') and public.saldo_tersedia(v.customer_id, v.pihak) < v.jumlah then
    raise exception 'Saldo ini sudah terpakai. Batalkan nota atau hapus pelunasan yang memakainya dulu.';
  end if;
  delete from saldo where id = p_id;
end $$;

-- simpan_nota: sama dengan 0008, ditambah p.potong_saldo & p.potong_saldo_beli (langsung).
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

-- simpan_pelunasan: sama dengan 0012, kini menghitung potongan saldo, dan boleh dibayar dari saldo.
-- p = { nota_id, pihak, jumlah, tanggal?, keterangan?, dari_saldo? (true = dari saldo customer, kas tetap) }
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
  v_cust bigint;
  v_sisa bigint;
  v_id bigint;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  select * into v_nota from nota where id = (p ->> 'nota_id')::bigint for update;
  if not found then raise exception 'Nota tidak ditemukan'; end if;
  if v_nota.status <> 'aktif' then raise exception 'Nota sudah dibatalkan'; end if;

  if v_pihak = 'pembeli' and v_nota.jenis in ('jual', 'langsung') then
    v_tagihan := v_nota.total; v_potong := v_nota.potong_saldo; v_dp := v_nota.dp; v_cust := v_nota.pembeli_id;
  elsif v_pihak = 'penjual' and v_nota.jenis = 'beli' then
    v_tagihan := v_nota.total; v_potong := v_nota.potong_saldo; v_dp := v_nota.dp; v_cust := v_nota.penjual_id;
  elsif v_pihak = 'penjual' and v_nota.jenis = 'langsung' then
    v_tagihan := v_nota.total_beli; v_potong := v_nota.potong_saldo_beli; v_dp := v_nota.dp_beli; v_cust := v_nota.penjual_id;
  else
    raise exception 'Pihak pelunasan tidak cocok dengan jenis nota';
  end if;

  v_sisa := v_tagihan - v_potong - public.bayar_tunai(v_tagihan, v_potong, v_dp)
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

-- Ringkasan satu bulan (owner). Sama dengan 0012, ditambah saldo customer:
-- kas ikut setoran/pengembalian saldo; pelunasan dari saldo tidak mengubah kas;
-- neraca memuat saldo pembeli (kewajiban) dan saldo di penjual (harta). Kunci lama tetap ada.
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
  -- arus kas bertanggal (date): pelunasan tunai, setoran/pengembalian saldo, kas lain
  kas_hari as (
    select tanggal, case pihak when 'pembeli' then jumlah else -jumlah end as arus from pl where not dari_saldo
    union all
    select tanggal, case when (pihak = 'pembeli') = (jenis = 'setor') then jumlah else -jumlah end
      from saldo where jenis <> 'awal'
    union all
    select tanggal, case jenis when 'tambah_modal' then jumlah else -jumlah end from kas_lain
  ),
  kas_sebelum as (
    select coalesce(v_kas_awal_usaha, 0)
      + coalesce((select sum(case pihak when 'pembeli' then tunai else -tunai end) from s where tanggal < t0), 0)
      + coalesce((select sum(arus) from kas_hari where tanggal < d0), 0) as kas
  ),
  -- posisi di awal & akhir bulan: sisa belum lunas dan saldo customer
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
        - coalesce((select sum(jumlah) from pl where pihak = 'penjual' and dari_saldo and tanggal < d1), 0) as saldo_penjual_akhir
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
    'tambah_modal', l.tambah, 'ambil_uang', l.ambil,
    'kas_akhir', h.kas_akhir,
    'nilai_stok_awal', st.awal, 'nilai_stok_akhir', st.akhir,
    'piutang_awal', ps.piutang_awal, 'piutang_akhir', ps.piutang_akhir,
    'hutang_awal', ps.hutang_awal, 'hutang_akhir', ps.hutang_akhir,
    'saldo_pembeli_awal', ps.saldo_pembeli_awal, 'saldo_pembeli_akhir', ps.saldo_pembeli_akhir,
    'saldo_penjual_awal', ps.saldo_penjual_awal, 'saldo_penjual_akhir', ps.saldo_penjual_akhir,
    'modal_awal', h.modal_awal,
    'total_harta', h.kas_akhir + st.akhir + ps.piutang_akhir + ps.saldo_penjual_akhir,
    'total_modal_laba', h.modal_awal + l.tambah - l.ambil + h.laba + ps.hutang_akhir + ps.saldo_pembeli_akhir
  ) into r
  from bulan b, uang u, plb, slb sl, aud, lain l, stok st, kas_sebelum k, posisi ps,
       lateral (select
         k.kas + u.uang_jual - u.uang_beli + u.uang_langsung + plb.masuk - plb.keluar
           + sl.pembeli_masuk - sl.pembeli_kembali - sl.penjual_keluar + sl.penjual_kembali
           + l.tambah - l.ambil as kas_akhir,
         k.kas + st.awal + ps.piutang_awal + ps.saldo_penjual_awal - ps.hutang_awal - ps.saldo_pembeli_awal as modal_awal,
         b.untung_penjualan + b.untung_langsung + aud.rp as laba) h;

  return r || jsonb_build_object('seimbang', (r ->> 'total_harta')::bigint = (r ->> 'total_modal_laba')::bigint);
end $$;

-- Izin fungsi (pola 0003/0005/0012).
revoke execute on function public.bayar_tunai(bigint, bigint, bigint) from public, anon;
grant execute on function public.bayar_tunai(bigint, bigint, bigint) to authenticated;
revoke execute on function public.saldo_tersedia(bigint, text) from public, anon, authenticated;
revoke execute on function public.simpan_saldo(jsonb) from public, anon;
grant execute on function public.simpan_saldo(jsonb) to authenticated;
revoke execute on function public.hapus_saldo(bigint) from public, anon;
grant execute on function public.hapus_saldo(bigint) to authenticated;
