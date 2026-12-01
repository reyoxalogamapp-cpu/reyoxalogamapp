import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { pesanGalatMuat } from '../lib/galatData'
import { Pesan } from './Pesan'
import { Tombol } from './Tombol'

/** Tampilkan "Memuat…" / galat + "Coba lagi" / isi, untuk satu query. */
export function DataTerisi<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) {
    return (
      <p role="status" className="m-0 text-[14px] text-teks-2">
        Memuat…
      </p>
    )
  }
  if (query.isError) {
    return (
      <div className="flex flex-col gap-2">
        <Pesan varian="galat">{pesanGalatMuat(query.error)}</Pesan>
        <Tombol varian="kedua" onClick={() => query.refetch()}>
          Coba lagi
        </Tombol>
      </div>
    )
  }
  return <>{children(query.data)}</>
}
