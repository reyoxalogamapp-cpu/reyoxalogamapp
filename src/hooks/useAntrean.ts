import { useSyncExternalStore } from 'react'
import { antrean, type ItemAntrean } from '../lib/antrean'
import { dengarSinyal, statusSinyal, type StatusSinyal } from '../lib/sinyal'

/**
 * Isi antrean perangkat (nota/audit yang belum sampai ke server), ikut berubah setiap antrean
 * berubah, juga dari tab lain. Satu salinan untuk semua komponen (banner, Beranda, Daftar nota,
 * Keluar). `undefined` = belum selesai dibaca dari IndexedDB.
 */
let isi: ItemAntrean[] | undefined
let nomorBaca = 0
let lepasAntrean: (() => void) | null = null
const pendengar = new Set<() => void>()

function baca() {
  const n = ++nomorBaca
  antrean.daftar().then(
    (d) => {
      if (n !== nomorBaca) return // ada pembacaan yang lebih baru
      isi = d
      pendengar.forEach((f) => f())
    },
    () => undefined,
  )
}

function langganan(f: () => void) {
  pendengar.add(f)
  if (!lepasAntrean) {
    lepasAntrean = antrean.dengar(baca)
    baca()
  }
  return () => {
    pendengar.delete(f)
    if (pendengar.size === 0) {
      lepasAntrean?.()
      lepasAntrean = null
    }
  }
}

export function useAntrean(): ItemAntrean[] | undefined {
  return useSyncExternalStore(langganan, () => isi)
}

/** Status sinyal ke server (lib/sinyal.ts) */
export function useSinyal(): StatusSinyal {
  return useSyncExternalStore(dengarSinyal, statusSinyal)
}
