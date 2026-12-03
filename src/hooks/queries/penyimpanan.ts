import { useQuery } from '@tanstack/react-query'
import { hitungPemakaian, type FotoHari, type Pemakaian, type PemakaianMentah } from '../../lib/penyimpanan'
import { supabase } from '../../lib/supabase'

/** Kunci cache; di-invalidate setelah foto/logo diunggah atau dihapus (ikut kunci turunannya). */
export const KUNCI_PENYIMPANAN = ['penyimpanan'] as const

/** Ruang penyimpanan file yang sudah terpakai (semua staff, RPC 0009). */
export function usePemakaianPenyimpanan() {
  return useQuery({
    queryKey: KUNCI_PENYIMPANAN,
    staleTime: 60_000,
    queryFn: async (): Promise<Pemakaian> => {
      const { data, error } = await supabase.rpc('pemakaian_penyimpanan')
      if (error) throw error
      return hitungPemakaian(data as unknown as PemakaianMentah)
    },
  })
}

/** Jumlah & ukuran foto per tanggal, untuk "Hapus foto lama" (khusus owner, RPC 0010). */
export function useFotoPerHari(enabled = true) {
  return useQuery({
    queryKey: [...KUNCI_PENYIMPANAN, 'per-hari'],
    enabled,
    queryFn: async (): Promise<FotoHari[]> => {
      const { data, error } = await supabase.rpc('foto_per_hari')
      if (error) throw error
      return data as unknown as FotoHari[]
    },
  })
}
