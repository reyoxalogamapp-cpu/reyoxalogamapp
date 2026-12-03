-- ===== 0009_pemakaian_penyimpanan.sql =====
-- Supaya pengguna tahu ruang penyimpanan file (kuota paket gratis Supabase 1 GB) sudah
-- terpakai berapa: jumlah byte foto stok (foto besar + gambar mini) dan file lain (logo).
--
-- Hanya membaca. Ukuran diambil dari storage.objects.metadata (yang dihitung Supabase),
-- termasuk file yang barisnya di foto_stok sudah terhapus, karena file itu tetap memakai kuota.
-- security definer: staff tidak punya izin baca bucket aset lewat API dan tidak perlu
-- melihat daftar file; yang dikembalikan hanya angka ringkas.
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
  from storage.objects o;
  return v;
end $$;

revoke execute on function public.pemakaian_penyimpanan() from public, anon;
grant execute on function public.pemakaian_penyimpanan() to authenticated;
