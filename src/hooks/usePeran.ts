import { createContext, useContext } from 'react'
import type { Peran } from '../lib/menu'
import type { Akun } from './queries/akun'

/**
 * Akun yang sedang masuk. Diisi oleh <WajibMasuk> setelah email ditemukan
 * aktif di tabel `pengguna`, jadi selalu ada di halaman dalam aplikasi.
 */
export const AkunContext = createContext<Akun | null>(null)

export function useAkun(): Akun {
  const akun = useContext(AkunContext)
  if (!akun) throw new Error('useAkun() hanya bisa dipakai di dalam <WajibMasuk>.')
  return akun
}

export function usePeran(): Peran {
  return useAkun().peran
}
