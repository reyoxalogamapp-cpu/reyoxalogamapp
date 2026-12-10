import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { PESAN_TERTAHAN, pesanGalatMuat } from '../lib/galatData'
import { Pesan } from './Pesan'
import { Tombol } from './Tombol'

/**
 * Tampilkan "Memuat…" / galat + "Coba lagi" / isi, untuk satu query.
 * Bila data sebelumnya sudah ada lalu pemuatan ulang gagal (mis. sinyal putus di tablet), isi lama
 * tetap tampil — form yang sedang diisi tidak boleh hilang (docs/RENCANA-TABLET.md 3).
 * Belum ada data dan browser offline (TanStack menunda pemuatan): pesan sinyal putus, bukan "Memuat…".
 */
export function DataTerisi<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending && query.fetchStatus === 'paused') return <Pesan varian="info">{PESAN_TERTAHAN}</Pesan>
  if (query.isPending) {
    return (
      <p role="status" className="m-0 text-[14px] text-teks-2">
        Memuat…
      </p>
    )
  }
  if (query.isError && query.data === undefined) {
    return (
      <div className="flex flex-col gap-2">
        <Pesan varian="galat">{pesanGalatMuat(query.error)}</Pesan>
        <Tombol varian="kedua" onClick={() => query.refetch()}>
          Coba lagi
        </Tombol>
      </div>
    )
  }
  return <>{children(query.data as T)}</>
}
