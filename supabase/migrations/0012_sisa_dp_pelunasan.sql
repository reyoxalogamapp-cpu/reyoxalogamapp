-- ===== 0012_sisa_dp_pelunasan.sql =====
-- Permintaan owner 2026-12-09: DP disambungkan ke keuangan (mengganti aturan 0008 "DP hanya keterangan").
--
-- - Kas hanya berubah sebesar uang yang benar-benar dibayar saat nota: DP bila diisi,
--   total bila DP kosong (= lunas, sama seperti sebelumnya).
-- - Sisa (total − DP) menjadi saldo belum lunas:
--     piutang = sisa yang masih harus dibayar PEMBELI ke usaha (nota jual & langsung, kolom dp)
--     hutang  = sisa yang masih harus dibayar usaha ke PENJUAL (nota beli: dp; langsung: dp_beli)
-- - Sisa dilunasi per nota lewat simpan_pelunasan() (owner & admin, boleh dicicil).
--   Pelunasan yang salah hanya bisa dihapus owner.
-- - Laba tidak berubah (tetap diakui saat nota). Nota cetak tidak berubah (Total, DP, Sisa saat nota dibuat).
-- - Nota yang dibatalkan: DP & pelunasannya tidak dihitung lagi, seperti nota itu tidak pernah ada.
--
-- Neraca: Kas + Nilai stok + Piutang = Modal awal + tambah modal − ambil uang + Laba + Hutang.

create table public.pelunasan (
  id bigint generated always as identity primary key,
  nota_id bigint not null references public.nota (id),
  -- pembeli: uang sisa diterima dari pembeli · penjual: uang sisa dibayar ke penjual
  pihak text not null check (pihak in ('pembeli', 'penjual')),
  tanggal date not null default ((now() at time zone 'Asia/Jakarta')::date),
  jumlah bigint not null check (jumlah > 0),
  keterangan text check (length(keterangan) <= 200),
  dibuat_oleh text not null,
  dibuat_pada timestamptz not null default now()
);
create index pelunasan_nota on public.pelunasan (nota_id, pihak);

alter table public.pelunasan enable row level security;
create policy staff_baca  on public.pelunasan for select to authenticated using (public.is_staff());
create policy owner_hapus on public.pelunasan for delete to authenticated using (public.is_owner());
-- Tambah hanya lewat simpan_pelunasan (memeriksa sisa). Tidak bisa diubah; yang salah dihapus owner.
revoke all on public.pelunasan from anon, authenticated;
grant select, delete on public.pelunasan to authenticated;

-- Sisa per nota per pihak (hanya nota aktif yang memakai DP di pihak itu).
-- security_invoker: RLS tabel nota/customer/pelunasan tetap berlaku untuk yang membaca.
create view public.sisa_nota with (security_invoker = true) as
with sisi as (
  select n.id as nota_id, 'pembeli'::text as pihak, n.pembeli_id as customer_id, n.total as tagihan, n.dp
    from public.nota n
   where n.status = 'aktif' and n.jenis in ('jual', 'langsung') and n.dp > 0
  union all
  select n.id, 'penjual', n.penjual_id,
         case n.jenis when 'langsung' then n.total_beli else n.total end,
         case n.jenis when 'langsung' then n.dp_beli else n.dp end
    from public.nota n
   where n.status = 'aktif' and n.jenis in ('beli', 'langsung')
     and (case n.jenis when 'langsung' then n.dp_beli else n.dp end) > 0
),
lunas as (
  select p.nota_id, p.pihak, sum(p.jumlah)::bigint as jumlah from public.pelunasan p group by 1, 2
)
select s.nota_id, n.nomor, n.jenis, n.tanggal, s.pihak, s.customer_id, c.nama as customer_nama,
       s.tagihan, s.dp,
       coalesce(l.jumlah, 0)::bigint as dilunasi,
       (s.tagihan - s.dp - coalesce(l.jumlah, 0))::bigint as sisa
  from sisi s
  join public.nota n on n.id = s.nota_id
  left join public.customer c on c.id = s.customer_id
  left join lunas l on l.nota_id = s.nota_id and l.pihak = s.pihak;

revoke all on public.sisa_nota from anon, authenticated;
grant select on public.sisa_nota to authenticated;

-- Catat pelunasan sisa satu nota (owner & admin).
-- p = { nota_id, pihak: 'pembeli' | 'penjual', jumlah, tanggal? (YYYY-MM-DD, bawaan hari ini), keterangan? }
create or replace function public.simpan_pelunasan(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_nota nota%rowtype;
  v_pihak text := p ->> 'pihak';
  v_jumlah bigint := nullif(p ->> 'jumlah', '')::bigint;
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_tanggal date := coalesce(nullif(p ->> 'tanggal', '')::date, (now() at time zone 'Asia/Jakarta')::date);
  v_tagihan bigint;
  v_dp bigint;
  v_sisa bigint;
  v_id bigint;
begin
  if not public.is_staff() then raise exception 'Akun tidak terdaftar'; end if;
  select * into v_nota from nota where id = (p ->> 'nota_id')::bigint for update;
  if not found then raise exception 'Nota tidak ditemukan'; end if;
  if v_nota.status <> 'aktif' then raise exception 'Nota sudah dibatalkan'; end if;

  if v_pihak = 'pembeli' and v_nota.jenis in ('jual', 'langsung') then
    v_tagihan := v_nota.total; v_dp := v_nota.dp;
  elsif v_pihak = 'penjual' and v_nota.jenis = 'beli' then
    v_tagihan := v_nota.total; v_dp := v_nota.dp;
  elsif v_pihak = 'penjual' and v_nota.jenis = 'langsung' then
    v_tagihan := v_nota.total_beli; v_dp := v_nota.dp_beli;
  else
    raise exception 'Pihak pelunasan tidak cocok dengan jenis nota';
  end if;

  v_sisa := case when v_dp > 0 then v_tagihan - v_dp else 0 end
    - coalesce((select sum(jumlah) from pelunasan where nota_id = v_nota.id and pihak = v_pihak), 0);
  if v_sisa <= 0 then raise exception 'Nota ini sudah lunas'; end if;
  if v_jumlah is null or v_jumlah <= 0 then raise exception 'Jumlah pelunasan harus lebih dari 0'; end if;
  if v_jumlah > v_sisa then raise exception 'Jumlah pelunasan tidak boleh lebih dari sisa'; end if;
  if v_tanggal > v_hari_ini then raise exception 'Tanggal pelunasan tidak boleh lewat hari ini'; end if;
  if v_tanggal < (v_nota.tanggal at time zone 'Asia/Jakarta')::date then
    raise exception 'Tanggal pelunasan tidak boleh sebelum tanggal nota';
  end if;

  insert into pelunasan (nota_id, pihak, tanggal, jumlah, keterangan, dibuat_oleh)
  values (v_nota.id, v_pihak, v_tanggal, v_jumlah, nullif(trim(p ->> 'keterangan'), ''), public.email_saya())
  returning id into v_id;
  return v_id;
end $$;

-- Ringkasan satu bulan (owner). Sama dengan 0002, kecuali kas kini memakai uang yang benar-benar
-- dibayar (DP / pelunasan), dan neraca memuat piutang & hutang. Kunci lama tetap ada.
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

  with n as (
    -- uang saat nota: DP bila diisi, total bila DP kosong (lunas); sisa = total − DP
    select x.*,
      case when x.jenis in ('jual', 'langsung') then case when x.dp > 0 then x.dp else x.total end else 0 end as uang_masuk,
      case x.jenis when 'beli' then case when x.dp > 0 then x.dp else x.total end
                   when 'langsung' then case when x.dp_beli > 0 then x.dp_beli else x.total_beli end
                   else 0 end as uang_keluar,
      case when x.jenis in ('jual', 'langsung') and x.dp > 0 then x.total - x.dp else 0 end as sisa_pembeli,
      case x.jenis when 'beli' then case when x.dp > 0 then x.total - x.dp else 0 end
                   when 'langsung' then case when x.dp_beli > 0 then x.total_beli - x.dp_beli else 0 end
                   else 0 end as sisa_penjual
    from nota x where x.status = 'aktif'
  ),
  -- pelunasan dari nota aktif saja
  pl as (
    select p.tanggal,
           case p.pihak when 'pembeli' then p.jumlah else 0 end as masuk,
           case p.pihak when 'penjual' then p.jumlah else 0 end as keluar
    from pelunasan p join nota x on x.id = p.nota_id where x.status = 'aktif'
  ),
  kas_sebelum as (
    select coalesce(v_kas_awal_usaha, 0)
      + coalesce((select sum(uang_masuk - uang_keluar) from n where tanggal < t0), 0)
      + coalesce((select sum(masuk - keluar) from pl where tanggal < d0), 0)
      + coalesce((select sum(case jenis when 'tambah_modal' then jumlah else -jumlah end)
                  from kas_lain where tanggal < d0), 0) as kas
  ),
  -- sisa belum lunas di awal & akhir bulan
  saldo as (
    select
      coalesce((select sum(sisa_pembeli) from n where tanggal < t0), 0) - coalesce((select sum(masuk) from pl where tanggal < d0), 0) as piutang_awal,
      coalesce((select sum(sisa_pembeli) from n where tanggal < t1), 0) - coalesce((select sum(masuk) from pl where tanggal < d1), 0) as piutang_akhir,
      coalesce((select sum(sisa_penjual) from n where tanggal < t0), 0) - coalesce((select sum(keluar) from pl where tanggal < d0), 0) as hutang_awal,
      coalesce((select sum(sisa_penjual) from n where tanggal < t1), 0) - coalesce((select sum(keluar) from pl where tanggal < d1), 0) as hutang_akhir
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
      count(*) filter (where jenis = 'langsung') as jumlah_langsung,
      coalesce(sum(uang_masuk) filter (where jenis = 'jual'), 0) as uang_jual,
      coalesce(sum(uang_keluar) filter (where jenis = 'beli'), 0) as uang_beli,
      coalesce(sum(uang_masuk - uang_keluar) filter (where jenis = 'langsung'), 0) as uang_langsung
    from n where tanggal >= t0 and tanggal < t1
  ),
  plb as (
    select coalesce(sum(masuk), 0) as masuk, coalesce(sum(keluar), 0) as keluar
    from pl where tanggal >= d0 and tanggal < d1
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
    'uang_jual', b.uang_jual, 'uang_beli', b.uang_beli, 'uang_langsung', b.uang_langsung,
    'pelunasan_masuk', plb.masuk, 'pelunasan_keluar', plb.keluar,
    'tambah_modal', l.tambah, 'ambil_uang', l.ambil,
    'kas_akhir', h.kas_akhir,
    'nilai_stok_awal', s.awal, 'nilai_stok_akhir', s.akhir,
    'piutang_awal', sd.piutang_awal, 'piutang_akhir', sd.piutang_akhir,
    'hutang_awal', sd.hutang_awal, 'hutang_akhir', sd.hutang_akhir,
    'modal_awal', h.modal_awal,
    'total_harta', h.kas_akhir + s.akhir + sd.piutang_akhir,
    'total_modal_laba', h.modal_awal + l.tambah - l.ambil + h.laba + sd.hutang_akhir
  ) into r
  from bulan b, plb, aud, lain l, stok s, kas_sebelum k, saldo sd,
       lateral (select
         k.kas + b.uang_jual - b.uang_beli + b.uang_langsung + plb.masuk - plb.keluar + l.tambah - l.ambil as kas_akhir,
         k.kas + s.awal + sd.piutang_awal - sd.hutang_awal as modal_awal,
         b.untung_penjualan + b.untung_langsung + aud.rp as laba) h;

  return r || jsonb_build_object('seimbang', (r ->> 'total_harta')::bigint = (r ->> 'total_modal_laba')::bigint);
end $$;

-- Izin fungsi baru (pola 0003/0005): hanya pengguna yang login.
revoke execute on function public.simpan_pelunasan(jsonb) from public, anon;
grant execute on function public.simpan_pelunasan(jsonb) to authenticated;
