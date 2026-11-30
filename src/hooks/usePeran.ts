import { createContext, useContext } from 'react'
import type { Peran } from '../lib/menu'

/**
 * Peran pengguna yang sedang masuk.
 *
 * SEMENTARA (Fase 0): bernilai 'owner' supaya seluruh menu terlihat saat meninjau shell.
 * Fase 2 mengisinya dari tabel `pengguna` setelah login, dan rute khusus owner dijaga.
 */
export const PeranContext = createContext<Peran>('owner')

export function usePeran(): Peran {
  return useContext(PeranContext)
}
