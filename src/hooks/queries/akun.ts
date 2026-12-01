import { useQuery } from '@tanstack/react-query'
import type { Peran } from '../../lib/menu'
import { supabase } from '../../lib/supabase'

export interface Akun {
  email: string
  nama: string
  peran: Peran
}

/**
 * Data pengguna yang sedang masuk, dari tabel `pengguna`.
 * `null` = email tidak terdaftar atau sudah dinonaktifkan (RLS menyembunyikan barisnya).
 * Galat jaringan dilempar sebagai galat, BUKAN dianggap "belum terdaftar".
 */
export function useAkunSaya(email: string | undefined) {
  return useQuery({
    queryKey: ['akun-saya', email],
    enabled: !!email,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Akun | null> => {
      const { data, error } = await supabase
        .from('pengguna')
        .select('email, nama, peran, aktif')
        .eq('email', email!)
        .maybeSingle()
      if (error) throw error
      if (!data || !data.aktif) return null
      // Peran tak dikenal diperlakukan sebagai admin (hak paling sedikit).
      return { email: data.email, nama: data.nama, peran: data.peran === 'owner' ? 'owner' : 'admin' }
    },
  })
}
