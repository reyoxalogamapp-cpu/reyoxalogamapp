import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { pathLogoDariUrl, siapkanLogo } from '../../lib/logo'
import { supabase } from '../../lib/supabase'
import type { Database } from '../../types/database'
import { KUNCI_PENYIMPANAN } from './penyimpanan'
import { pastikanTersimpan } from './simpan'

export type Pengaturan = Database['public']['Tables']['pengaturan']['Row']
type UbahPengaturan = Pick<
  Database['public']['Tables']['pengaturan']['Update'],
  'nama_usaha' | 'alamat' | 'no_wa' | 'catatan_nota' | 'kas_awal' | 'tanggal_mulai' | 'logo_url'
>

const KUNCI = ['pengaturan'] as const

/** Data usaha (satu baris). Dibaca semua staff; dipakai untuk logo di shell. */
export function usePengaturan(enabled = true) {
  return useQuery({
    queryKey: KUNCI,
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Pengaturan | null> => {
      const { data, error } = await supabase.from('pengaturan').select('*').eq('id', 1).maybeSingle()
      if (error) throw error
      return data
    },
  })
}

async function ubah(isi: UbahPengaturan) {
  pastikanTersimpan(
    await supabase
      .from('pengaturan')
      .update({ ...isi, diubah_pada: new Date().toISOString() })
      .eq('id', 1)
      .select('id'),
  )
}

/** Owner saja (RLS). */
export function useUbahPengaturan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ubah,
    // Kas awal & tanggal mulai ikut menentukan ringkasan bulan
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: KUNCI }), qc.invalidateQueries({ queryKey: ['ringkasan'] })]),
  })
}

/** Hapus file logo lama dari bucket (tidak wajib berhasil). */
async function hapusLogoLama(urlLama: string | null | undefined) {
  const path = pathLogoDariUrl(urlLama)
  if (path) await supabase.storage.from('aset').remove([path])
}

/** Unggah logo baru (owner): perkecil → bucket `aset` → simpan URL publik di pengaturan. */
export function useGantiLogo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, urlLama }: { file: File; urlLama: string | null }) => {
      const blob = await siapkanLogo(file)
      const path = `logo-${Date.now()}.png`
      const up = await supabase.storage.from('aset').upload(path, blob, { contentType: 'image/png', upsert: false })
      if (up.error) throw up.error
      const url = supabase.storage.from('aset').getPublicUrl(path).data.publicUrl
      try {
        await ubah({ logo_url: url })
      } catch (e) {
        await supabase.storage.from('aset').remove([path])
        throw e
      }
      await hapusLogoLama(urlLama)
    },
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: KUNCI }), qc.invalidateQueries({ queryKey: KUNCI_PENYIMPANAN })]),
  })
}

/** Kembali ke /logo-reyoxa.png bawaan. */
export function usePakaiLogoBawaan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (urlLama: string | null) => {
      await ubah({ logo_url: null })
      await hapusLogoLama(urlLama)
    },
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: KUNCI }), qc.invalidateQueries({ queryKey: KUNCI_PENYIMPANAN })]),
  })
}
