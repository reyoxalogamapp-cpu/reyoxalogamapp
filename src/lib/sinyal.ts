/**
 * Status sinyal ke server (docs/RENCANA-TABLET.md 3.3).
 *
 * `navigator.onLine` tidak cukup: tablet bisa tersambung Wi-Fi tanpa internet. Karena itu:
 * - offline bila permintaan terakhir gagal karena jaringan (atau browser memberi event `offline`);
 * - online lagi setelah `rpc('ping')` berhasil (dicek oleh pengirim antrean, lib/kirimAntrean.ts).
 */

export type StatusSinyal = 'online' | 'offline'

let status: StatusSinyal = typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online'
const pendengar = new Set<() => void>()

export function statusSinyal(): StatusSinyal {
  return status
}

export function aturSinyal(baru: StatusSinyal) {
  if (baru === status) return
  status = baru
  for (const f of pendengar) f()
}

/** Untuk useSyncExternalStore: dipanggil setiap status berubah. */
export function dengarSinyal(fn: () => void): () => void {
  pendengar.add(fn)
  return () => pendengar.delete(fn)
}
