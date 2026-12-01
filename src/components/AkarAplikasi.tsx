import { useEffect } from 'react'
import { Outlet, useMatches } from 'react-router'

/** Judul rute (dari `handle.judul` di routes.tsx) */
export interface HandleRute {
  judul?: string
}

/**
 * Akar semua rute: memasang judul tab/jendela sesuai halaman,
 * mis. "Audit & keuntungan · Reyoxa Logam" (juga dibacakan pembaca layar).
 */
export function AkarAplikasi() {
  const judul = [...useMatches()]
    .reverse()
    .map((m) => (m.handle as HandleRute | undefined)?.judul)
    .find(Boolean)
  useEffect(() => {
    document.title = judul ? `${judul} · Reyoxa Logam` : 'Reyoxa Logam'
  }, [judul])
  return <Outlet />
}
