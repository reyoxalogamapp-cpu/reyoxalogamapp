import { useSyncExternalStore } from 'react'

/** true selama media query cocok (ikut berubah saat layar diputar/diubah ukurannya). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (ubah) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', ubah)
      return () => m.removeEventListener('change', ubah)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Pengguna memilih "kurangi gerakan" di perangkatnya */
export function useGerakDikurangi(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}
