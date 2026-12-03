import { useQuery } from '@tanstack/react-query'
import { hitungPemakaian, type Pemakaian, type PemakaianMentah } from '../../lib/penyimpanan'
import { supabase } from '../../lib/supabase'

/** Kunci cache; di-invalidate setelah foto/logo diunggah atau dihapus. */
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
