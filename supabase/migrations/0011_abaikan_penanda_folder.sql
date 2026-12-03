-- ===== 0011_abaikan_penanda_folder.sql =====
-- Dashboard Supabase meninggalkan berkas kosong `.emptyFolderPlaceholder` (0 byte) sebagai
-- penanda folder, misalnya setelah semua foto di satu folder dihapus lewat Dashboard.
-- Berkas itu bukan foto: jangan dihitung di "Penyimpanan foto" (0009) maupun "Hapus foto lama" (0010).
-- Hanya membaca; isi lain kedua fungsi sama seperti sebelumnya.

create or replace function public.pemakaian_penyimpanan() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_staff() then
    raise exception 'Hanya pengguna terdaftar yang bisa melihat pemakaian penyimpanan' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'foto_byte', coalesce(sum((o.metadata ->> 'size')::bigint) filter (where o.bucket_id = 'foto-stok'), 0),
    'foto_jumlah', count(*) filter (where o.bucket_id = 'foto-stok' and o.name not like '%\_kecil.jpg'),
    'lain_byte', coalesce(sum((o.metadata ->> 'size')::bigint) filter (where o.bucket_id <> 'foto-stok'), 0)
  ) into v
  from storage.objects o
  where o.name not like '%.emptyFolderPlaceholder';
  return v;
end $$;

revoke execute on function public.pemakaian_penyimpanan() from public, anon;
grant execute on function public.pemakaian_penyimpanan() to authenticated;

create or replace function public.foto_per_hari() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_owner() then
    raise exception 'Hanya owner yang bisa menghapus foto lama' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('tanggal', t.tanggal, 'foto', t.foto, 'byte', t.byte) order by t.tanggal), '[]'::jsonb)
  into v
  from (
    select split_part(o.name, '/', 1) as tanggal,
           count(*) filter (where o.name not like '%\_kecil.jpg') as foto,
           coalesce(sum((o.metadata ->> 'size')::bigint), 0) as byte
    from storage.objects o
    where o.bucket_id = 'foto-stok'
      and o.name not like '%.emptyFolderPlaceholder'
    group by 1
  ) t;
  return v;
end $$;

revoke execute on function public.foto_per_hari() from public, anon;
grant execute on function public.foto_per_hari() to authenticated;
