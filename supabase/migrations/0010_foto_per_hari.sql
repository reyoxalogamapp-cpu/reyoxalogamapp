-- ===== 0010_foto_per_hari.sql =====
-- Untuk fitur "Hapus foto lama" (Pengaturan → Penyimpanan foto, khusus owner):
-- ringkasan berkas di bucket foto-stok per tanggal (folder `<tanggal>/`), supaya owner
-- melihat berapa foto & berapa MB yang akan terhapus sebelum memilih batas tanggal.
--
-- Hanya membaca. Penghapusan berkas tetap lewat Storage API dari aplikasi (Supabase
-- menolak DELETE langsung ke storage.objects), dengan izin owner yang sudah ada:
-- policy foto_owner_hapus (0004) dan owner_hapus di foto_stok (0003).
-- Berkas yang catatannya di foto_stok sudah hilang tetap ikut, karena tetap memakai kuota.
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
    group by 1
  ) t;
  return v;
end $$;

revoke execute on function public.foto_per_hari() from public, anon;
grant execute on function public.foto_per_hari() to authenticated;
