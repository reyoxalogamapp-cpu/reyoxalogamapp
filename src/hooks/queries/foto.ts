import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { kompresFoto, pathFoto, pathKecil } from '../../lib/foto'
import { supabase } from '../../lib/supabase'
import { hariIniJakarta } from '../../lib/tanggal'
import { KUNCI_PENYIMPANAN } from './penyimpanan'
import { pastikanTersimpan } from './simpan'

const BUCKET = 'foto-stok'
/** Masa berlaku signed URL (detik), SPEC 5.4: createSignedUrl(path, 3600) */
const MASA_URL = 3600
const KUNCI = ['foto'] as const

export interface FotoStok {
  id: number
  tanggal: string
  path: string
  barang_id: number | null
  dibuat_oleh: string
  dibuat_pada: string
  barang: { nama: string } | null
}

/** Foto yang siap ditampilkan (sudah punya alamat gambar). */
export interface FotoTampil extends FotoStok {
  /** Foto besar. undefined = alamat belum siap; null = gagal dibuat */
  url?: string | null
  /** Foto kecil untuk grid. undefined = belum siap; null = tidak ada (pakai `url`) */
  urlKecil?: string | null
}

/** Foto stok pada rentang tanggal "YYYY-MM-DD" (`sampai` tidak termasuk), terbaru di atas per tanggal. */
export function useFotoStok(dari: string, sampai: string) {
  return useQuery({
    queryKey: [...KUNCI, dari, sampai],
    queryFn: async (): Promise<FotoStok[]> => {
      const { data, error } = await supabase
        .from('foto_stok')
        .select('id, tanggal, path, barang_id, dibuat_oleh, dibuat_pada, barang(nama)')
        .gte('tanggal', dari)
        .lt('tanggal', sampai)
        .order('tanggal', { ascending: false })
        .order('dibuat_pada')
        .order('id')
      if (error) throw error
      return data
    },
  })
}

// Signed URL disimpan dan dipakai ulang selama masih berlaku > 10 menit, supaya
// gambar tidak diunduh ulang setiap data dimuat ulang (alamat baru = unduh baru).
const simpananUrl = new Map<string, { url: string | null; sampai: number }>()

async function urlTertanda(paths: string[]): Promise<Map<string, string | null>> {
  const kini = Date.now()
  const perlu = paths.filter((p) => {
    const s = simpananUrl.get(p)
    return !s || s.sampai - kini < 10 * 60_000
  })
  if (perlu.length) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(perlu, MASA_URL)
    if (error) throw error
    data.forEach((d, i) => simpananUrl.set(d.path ?? perlu[i], { url: d.error ? null : d.signedUrl, sampai: kini + MASA_URL * 1000 }))
  }
  return new Map(paths.map((p) => [p, simpananUrl.get(p)?.url ?? null]))
}

/** Tambahkan alamat gambar (signed URL 1 jam) ke daftar foto. */
export function useFotoTampil(foto: FotoStok[] | undefined) {
  const paths = (foto ?? []).flatMap((f) => [f.path, pathKecil(f.path)])
  const url = useQuery({
    queryKey: ['url-foto', paths],
    enabled: paths.length > 0,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
    queryFn: () => urlTertanda(paths),
  })
  const tampil: FotoTampil[] = (foto ?? []).map((f) => ({
    ...f,
    url: url.data?.has(f.path) ? url.data.get(f.path) : undefined,
    urlKecil: url.data?.has(pathKecil(f.path)) ? url.data.get(pathKecil(f.path)) : undefined,
  }))
  return { foto: tampil, memuat: url.isPending && paths.length > 0, galat: url.error }
}

/**
 * Ambil foto stok (staff): kompres di HP → unggah ke `foto-stok/<tanggal>/<uuid>.jpg`
 * (+ foto kecil) → catat di tabel `foto_stok`. Tanggal & pengunggah diisi server.
 */
export function useUnggahFoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, barangId }: { file: Blob; barangId: number | null }) => {
      const { besar, kecil } = await kompresFoto(file)
      const path = pathFoto(hariIniJakarta(), crypto.randomUUID())
      const st = supabase.storage.from(BUCKET)
      const opsi = { contentType: 'image/jpeg', cacheControl: '31536000' }
      const b = await st.upload(path, besar, opsi)
      if (b.error) throw b.error
      // Foto kecil hanya pelengkap: kalau gagal, grid memakai foto besar.
      await st.upload(pathKecil(path), kecil, opsi)
      const { error } = await supabase.from('foto_stok').insert({ path, barang_id: barangId })
      if (error) {
        await st.remove([path, pathKecil(path)])
        throw error
      }
      return { path, ukuran: besar.size }
    },
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: KUNCI }), qc.invalidateQueries({ queryKey: KUNCI_PENYIMPANAN })]),
  })
}

/** Hapus foto (owner): catatan dihapus dulu, lalu berkasnya. */
export function useHapusFoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (f: { id: number; path: string }) => {
      pastikanTersimpan(await supabase.from('foto_stok').delete().eq('id', f.id).select('id'))
      // Berkas yang gagal dihapus tidak tampil di mana pun (tidak ada catatannya).
      await supabase.storage.from(BUCKET).remove([f.path, pathKecil(f.path)])
      simpananUrl.delete(f.path)
      simpananUrl.delete(pathKecil(f.path))
    },
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: KUNCI }), qc.invalidateQueries({ queryKey: KUNCI_PENYIMPANAN })]),
  })
}

/** Semua berkas di satu folder tanggal (foto + gambar mini), per 1.000 berkas. */
async function berkasTanggal(tanggal: string): Promise<string[]> {
  const hasil: string[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(tanggal, { limit: 1000, offset })
    if (error) throw error
    // id null = sub-folder (tidak dipakai aplikasi), dilewati
    hasil.push(...data.filter((x) => x.id).map((x) => `${tanggal}/${x.name}`))
    if (data.length < 1000) return hasil
  }
}

/**
 * Hapus foto lama (owner): semua foto dengan tanggal SEBELUM `sebelum`.
 * Catatan foto dihapus lebih dulu (tidak ada foto "rusak" yang tampil), lalu berkasnya
 * per folder tanggal lewat Storage API (Supabase menolak DELETE langsung di SQL).
 * Berkas tanpa catatan (mis. sisa data uji) ikut terhapus karena tetap memakai kuota.
 */
export function useHapusFotoLama() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ sebelum, hari, onMaju }: { sebelum: string; hari: string[]; onMaju?: (selesai: number) => void }) => {
      const { error } = await supabase.from('foto_stok').delete().lt('tanggal', sebelum)
      if (error) throw error
      let berkas = 0
      for (const [i, t] of hari.entries()) {
        const paths = await berkasTanggal(t)
        for (let j = 0; j < paths.length; j += 100) {
          const potong = paths.slice(j, j + 100)
          const r = await supabase.storage.from(BUCKET).remove(potong)
          if (r.error) throw r.error
          // Tanpa izin hapus, Storage tidak memberi galat tetapi juga tidak menghapus apa pun
          if (r.data.length === 0) throw { code: '42501', message: 'Tidak ada berkas yang terhapus' }
          berkas += r.data.length
          for (const p of potong) simpananUrl.delete(p)
        }
        onMaju?.(i + 1)
      }
      return { berkas }
    },
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: KUNCI }), qc.invalidateQueries({ queryKey: KUNCI_PENYIMPANAN })]),
  })
}
